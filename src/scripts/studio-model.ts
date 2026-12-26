import { comparisonFor, comparisonIndex } from '../lib/studio/listening-presets';
import { models } from '../lib/studio/index';
import { initial, clamp, fs, defaults, type Result } from '../lib/studio/core';
import { charts, download, chartCSV } from './studio-charts';
import { decodeClip, player } from './studio-audio';

export function initModel() {
  const host = document.getElementById('model');
  if (!host) return;
  const id = host.dataset.study!,
    spec = models[id];
  const byId = (name: string) => document.getElementById(name)!;
  const inputs = Array.from(host.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-param]'));
  const entries = Array.from(host.querySelectorAll<HTMLInputElement>('.counts input'));
  const anchors = Array.from(host.querySelectorAll<HTMLInputElement>('.pitch-anchors input'));
  const notice = byId('notice'),
    tracks = byId('tracks');
  // Keep playback next to the comparison switches, also in mobile reading order.
  host.querySelector('.comparison')?.after(tracks);
  const listen = player();
  const presets = comparisonFor(id)?.choices ?? [];
  const switches = Array.from(host.querySelectorAll<HTMLButtonElement>('[data-compare]'));
  const entry = presets[comparisonIndex(location.search)]?.values ?? defaults(spec);
  let state = initial(id),
    params = [...entry],
    result: Result | undefined;
  let scheduled = 0,
    ready = !spec.speech,
    base: Float32Array | undefined;
  const undo: Float32Array[][] = [];
  let point = 0;
  const history = () => {
    undo.push(state.pixels.map((r) => r.slice()));
    if (undo.length > 20) undo.shift();
  };
  function set(i: number, v: number) {
    const input = inputs[i];
    const step = Number(input.getAttribute('step')) || 1,
      min = Number(input.getAttribute('min'));
    input.value = String(min + Math.round((v - min) / step) * step);
    params[i] = +input.value;
  }
  let previous: number[] = [];
  function drag(x: number, y: number, phase: string) {
    if (id === 'paint' || id === 'strf') {
      if (phase === 'start') {
        history();
        previous = [];
      }
      const cells = state.pixels,
        a = x * (cells[0].length - 1),
        b = y * (cells.length - 1);
      const radius = id === 'paint' ? params[1] : 0.84;
      const [oldX = a, oldY = b] = previous;
      const n = Math.max(1, Math.ceil(Math.hypot(a - oldX, b - oldY) * 2));
      for (let k = 1; k <= n; k++) {
        const u = oldX + ((a - oldX) * k) / n,
          v = oldY + ((b - oldY) * k) / n;
        for (let i = Math.max(0, Math.floor(v - radius)); i < Math.min(cells.length, v + radius + 1); i++)
          for (
            let j = Math.max(0, Math.floor(u - radius));
            j < Math.min(cells[i].length, u + radius + 1);
            j++
          )
            if (Math.hypot(i - v, j - u) <= radius)
              cells[i][j] = id === 'paint' ? 1 - params[0] : [1, -1, 0][params[1]];
      }
      previous = [a, b];
    }
    if (id === 'mandarin-contour') {
      if (phase === 'start') point = Math.round(x * 4);
      state.path[point] = Math.round(65 + 285 * y);
    }
    if (id === 'vowels') {
      set(0, 950 - 730 * y);
      set(1, 3000 - 2200 * x);
    }
    if (id === 'hrtf') {
      set(0, (Math.atan2(x - 0.5, y - 0.5) * 180) / Math.PI);
      set(2, (6 * Math.hypot(x - 0.5, y - 0.5)) / Math.cos((params[1] * Math.PI) / 180));
    }
    if (id === 'beam') set(4, 180 * x - 90);
    if (id === 'poles') {
      const k = params[4] * 2;
      set(k, 3 * Math.hypot(x - 0.5, y - 0.5));
      set(k + 1, (Math.atan2(Math.abs(y - 0.5), x - 0.5) * 180) / Math.PI);
    }
    refresh();
  }
  const draw = charts(
    byId('plots'),
    id,
    ['paint', 'strf', 'mandarin-contour', 'vowels', 'hrtf', 'beam', 'poles'].includes(id) ? drag : undefined,
  );
  function updateAudio(data: Result) {
    const group = tracks.querySelector('.choices')!;
    const list = Object.entries(data.audio || {});
    while (group.childElementCount > list.length) group.lastElementChild!.remove();
    tracks.hidden = !list.length;
    let peak = 1e-9;
    for (const [, track] of list)
      for (const row of track) for (const sample of row) peak = Math.max(peak, Math.abs(sample));
    list.forEach(([name, channels], i) => {
      const btn = group.querySelectorAll('button')[i] ?? document.createElement('button');
      btn.textContent = '▶ ' + name;
      btn.onclick = async () => {
        // A slider can change in the same frame as the play request.
        if (scheduled) {
          renderResult();
          btn.click();
          return;
        }
        notice.textContent = '';
        if (btn.dataset.playing) {
          listen.stop();
          return;
        }
        const clear = () => {
          delete btn.dataset.playing;
          btn.textContent = '▶ ' + name;
        };
        try {
          const gain = Math.min(data.playbackGain ?? Infinity, 0.18 / peak);
          const ok = await listen.play(channels, gain, clear, i === 0 ? data.spatial : undefined);
          if (ok) {
            btn.dataset.playing = 'true';
            btn.textContent = '■ 停止';
          }
        } catch {
          clear();
          notice.textContent = '当前浏览器无法播放所选音频。';
        }
      };
      if (!btn.isConnected) group.append(btn);
    });
  }
  function renderResult() {
    cancelAnimationFrame(scheduled);
    scheduled = 0;
    result = spec.run(params, state);
    draw(result.plots, id === 'paint' ? state.pixels : undefined);
    byId('model-note').textContent = result.note;
    updateAudio(result);
  }
  function refresh() {
    listen.stop();
    if (id === 'virtual-ci') {
      inputs[1].setAttribute('max', String(params[0]));
      params[1] = Math.min(params[1], params[0]);
    }
    inputs.forEach((el, i) => {
      const k = spec.knobs[i];
      el.value = String(params[i]);
      if (k.length !== 3) {
        const text = String(params[i]) + ' ' + (k[5] || '');
        el.parentElement!.querySelector('output')!.textContent = text;
        el.setAttribute('aria-valuetext', text);
      }
    });
    switches.forEach((btn, i) => {
      const matches = presets[i].values.every((v, j) => params[j] === v);
      btn.setAttribute('aria-pressed', String(matches));
    });
    if (id === 'timbre') inputs[1].disabled = inputs[2].disabled = params[4] === 1;
    anchors.forEach((el, i) => (el.value = String(state.path[i])));
    entries.forEach((el, i) => {
      if (el !== document.activeElement) el.value = String(state.counts[i >> 2][i % 4]);
    });
    if (!ready) return;
    cancelAnimationFrame(scheduled);
    scheduled = requestAnimationFrame(renderResult);
  }
  switches.forEach((btn, i) => {
    btn.onclick = () => {
      params = [...presets[i].values];
      refresh();
    };
  });
  inputs.forEach(
    (el, i) =>
      (el.oninput = () => {
        params[i] = +el.value;
        refresh();
      }),
  );
  anchors.forEach(
    (el, i) =>
      (el.onchange = () => {
        state.path[i] = clamp(+el.value, 65, 350);
        refresh();
      }),
  );
  entries.forEach((el, i) => {
    el.oninput = () => {
      state.counts[i >> 2][i % 4] = clamp(Math.round(+el.value), 0, 999);
      refresh();
    };
    el.onblur = () => (el.value = String(state.counts[i >> 2][i % 4]));
  });
  host.querySelectorAll<HTMLButtonElement>('[data-vowel]').forEach(
    (b, i) =>
      (b.onclick = () => {
        set(0, [780, 300, 340][i]);
        set(1, [1250, 2350, 850][i]);
        refresh();
      }),
  );
  host.querySelectorAll<HTMLButtonElement>('[data-tone]').forEach(
    (b, i) =>
      (b.onclick = () => {
        state.path = [
          [216, 216, 216, 216, 216],
          [135, 130, 150, 185, 218],
          [140, 110, 90, 115, 165],
          [210, 189, 165, 150, 136],
        ][i];
        refresh();
      }),
  );
  if (byId('undo'))
    byId('undo').onclick = () => {
      state.pixels = undo.pop() || state.pixels;
      refresh();
    };
  if (byId('erase'))
    byId('erase').onclick = () => {
      history();
      state.pixels.forEach((r) => r.fill(0));
      refresh();
    };
  if (byId('rerun'))
    byId('rerun').onclick = () => {
      state.seed++;
      refresh();
    };
  host.querySelector<HTMLButtonElement>('.reset')!.onclick = () => {
    state = { ...initial(id), a: state.a, b: state.b };
    params = [...entry];
    undo.length = 0;
    refresh();
  };
  byId('save-data').onclick = () => {
    if (scheduled) renderResult();
    if (result) download(id + '.csv', chartCSV(result.plots));
  };
  byId('save-settings').onclick = () => {
    const values = Object.fromEntries(
      spec.knobs.map((k, i) => [k[0], k.length === 3 ? k[1][params[i]] : params[i]]),
    );
    download(
      id + '.json',
      JSON.stringify(
        {
          id,
          values,
          seed: state.seed,
          path: anchors.length ? state.path : undefined,
          counts: entries.length ? state.counts : undefined,
          mask: ['paint', 'strf'].includes(id) ? state.pixels.map((r) => Array.from(r)) : undefined,
          inputs: Array.from(host.querySelectorAll<HTMLInputElement>('[data-local]'), (el) =>
            el.files?.length ? 'local' : 'demo',
          ),
        },
        null,
        2,
      ),
      'application/json',
    );
  };
  refresh();
  if (!spec.speech) return;
  const files = Array.from(host.querySelectorAll<HTMLInputElement>('[data-local]'));
  let ticket = 0;
  async function restore() {
    const request = ++ticket;
    notice.textContent = '正在载入示例语音…';
    try {
      if (!base) {
        const response = await fetch(host!.dataset.speech!);
        if (!response.ok) throw new Error();
        base = await decodeClip(await response.arrayBuffer(), 6);
      }
      if (request !== ticket) return;
      state.a = base.slice(0, fs * 3);
      state.b = base.slice(fs * 3);
      files.forEach((el) => (el.value = ''));
      ready = true;
      notice.textContent = '';
      refresh();
    } catch {
      if (request === ticket) notice.textContent = '示例载入失败。可使用本地录音或重试。';
    }
  }
  files.forEach(
    (el, i) =>
      (el.onchange = async () => {
        const file = el.files?.[0];
        if (!file) return;
        listen.stop();
        const request = ++ticket;
        notice.textContent = '正在本地解码…';
        try {
          if (file.size > 30 * 1024 * 1024) throw new Error();
          const decoded = await decodeClip(await file.arrayBuffer(), 3);
          if (ticket !== request) return;
          if (i) state.b = decoded;
          else state.a = decoded;
          if (base && !state.a.length) state.a = base.slice(0, fs * 3);
          if (base && !state.b.length) state.b = base.slice(fs * 3);
          ready = !!state.a.length && (spec.speech !== 2 || !!state.b.length);
          notice.textContent = ready ? '已在本地载入。' : '请载入另一路音频。';
          refresh();
        } catch {
          notice.textContent = '请选用浏览器可解码、30 MB 以内的短录音。';
          el.value = '';
        }
      }),
  );
  byId('restore').onclick = restore;
  void restore();
}
