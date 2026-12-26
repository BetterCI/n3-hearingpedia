import { fs } from '../lib/studio/core';
import { size, type Program, type Rendered } from '../lib/ci-map';
import { createPlayer } from './hearing-aid-player';
import { chartInfo } from './ci-map-chart';
import { mint, violet } from './real-ear-plot';

const el = (id: string) => document.getElementById(id)!;
const input = (id: string) => el(id) as HTMLInputElement;
const btn = (id: string) => el(id) as HTMLButtonElement;
const put = (id: string, s: string) => (el(id).textContent = s);
async function source() {
  const res = await fetch(el('mapping').dataset.audio!);
  if (!res.ok) throw Error('sample');
  const decoded = await new OfflineAudioContext(1, fs, fs).decodeAudioData(await res.arrayBuffer());
  return decoded.getChannelData(0).slice();
}
export function initAudio() {
  const canvas = el('heatmap') as HTMLCanvasElement,
    overlay = el('pending');
  const buttons = document.querySelectorAll<HTMLButtonElement>('#mapping [data-track]');
  const needle = document.createElement('i');
  needle.className = 'playhead';
  el('sound-plot').append(needle);
  let samples: Float32Array | undefined, pair: Rendered[] | undefined;
  let revision = 0,
    worker: Worker | undefined,
    side = 1,
    key = '',
    showing = false,
    programs: Program[] = [];
  const player = createPlayer((t, playing) => {
    put('play', playing ? '暂停' : '播放');
    put('time', t.toFixed(2) + ' s');
    input('seek').value = String(t);
    needle.style.left = `calc(32px + (100% - 44px) * ${t / Number(input('seek').max)})`;
  });
  player.match(false);
  function paint() {
    if (!showing || !pair || !canvas.clientWidth) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const scale = window.devicePixelRatio || 1;
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);
    const width = w - 44,
      block = (h - 20) / 2,
      dy = (block - 28) / size;
    const color = Array.from({ length: 101 }, (_, v) =>
      v === 0
        ? '#1c2942'
        : v <= 60
          ? `rgb(${32 + 1.4 * v},${52 + 2.9 * v},${82 + 2 * v})`
          : `rgb(${116 + 3.4 * (v - 60)},${226 - 0.45 * (v - 60)},${202 - 2 * (v - 60)})`,
    );
    ctx.font = '12px system-ui';
    ctx.textBaseline = 'middle';
    pair.forEach(({ raster, bins }, j) => {
      const y = j * block;
      ctx.fillStyle = j ? mint : violet;
      ctx.textAlign = 'left';
      ctx.fillText(j ? 'B · 当前' : 'A · 参考', 0, y + 9);
      for (let i = 0; i < size; i++) {
        const top = y + 22 + (size - 1 - i) * dy;
        if (i === 0 || i === size - 1) {
          ctx.fillStyle = '#c7d5ef';
          ctx.fillText('E' + (i + 1), 0, top + dy / 2);
        }
        for (let k = 0; k < bins; k++) {
          ctx.fillStyle = color[raster[i * bins + k]];
          ctx.fillRect(32 + (width * k) / bins, top, width / bins + 0.3, dy - 0.55);
        }
      }
    });
    ctx.fillStyle = '#c7d5ef';
    ctx.textAlign = 'center';
    for (let t = 0; t <= 6; t++) ctx.fillText(t + 's', 32 + (width * t) / 6, h - 7);
  }
  new ResizeObserver(paint).observe(canvas);
  function status() {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === side)));
    if (!pair) return;
    const silent = !pair[side].peak;
    put(
      'listen-note',
      silent
        ? '当前方案没有输出。请切换另一方案，或返回编辑区启用电极。'
        : keyOf(programs[0]) === keyOf(programs[1])
          ? '两套方案相同。返回调节区，改变 B 后再来比较。'
          : input('match').checked
            ? '已按整段声音匹配均方根幅度。比较音色时，可以反复切换 A 和 B。'
            : '两套方案共用相同的缩放系数。可勾选幅度匹配，比较整体强弱以外的差别。',
    );
    const db = (s: Rendered) => (s.rms ? (20 * Math.log10(s.rms)).toFixed(1) + ' dB' : '静音');
    chartInfo(
      '双方案输出对照',
      [
        ['低 → 高 · 共用色标', mint],
        ['E12 高频端在上', violet],
      ],
      '色块为映射峰值 · 下方读数为监听缩放前相对数字幅度 1 的 RMS',
      [
        ['A · RMS', db(pair[0]), violet],
        ['B · RMS', db(pair[1]), mint],
        ['当前监听', side ? 'B · 当前' : 'A · 参考'],
        ['幅度匹配', input('match').checked && pair.every((p) => p.peak) ? '开启' : '关闭'],
      ],
    );
  }
  function keyOf(p: Program | Program[]) {
    return JSON.stringify(p);
  }
  function disable(v: boolean) {
    input('seek').disabled = btn('play').disabled = btn('stop').disabled = v;
    input('loop').disabled = input('match').disabled = v;
    buttons.forEach((b) => (b.disabled = v));
    needle.hidden = v;
    overlay.hidden = !v;
  }
  function fail() {
    player.pause(true);
    pair = undefined;
    key = '';
    disable(true);
    overlay.textContent = '语音生成失败';
    put('listen-note', '请检查页面是否能访问参考录音，然后选择「重新生成」。其他练习仍可使用。');
    worker?.terminate();
    worker = undefined;
  }
  async function build() {
    const ticket = ++revision;
    player.pause(true);
    worker?.terminate();
    worker = undefined;
    disable(true);
    pair = undefined;
    key = '';
    chartInfo('双方案输出对照', [], '正在处理参考语音…', []);
    overlay.textContent = '正在生成 A、B 两套声码器输出…';
    put('listen-note', '本地合成约 6 秒的语音，不会自动播放。');
    try {
      const x = samples ?? (await source());
      if (ticket !== revision) return;
      samples = x;
      const engine = (worker = new Worker(new URL('./ci-map.worker.ts', import.meta.url), {
        type: 'module',
      }));
      engine.onerror = () => {
        if (ticket === revision) fail();
      };
      engine.onmessage = (event: MessageEvent<{ pair?: Rendered[] }>) => {
        if (ticket !== revision) return;
        engine.terminate();
        worker = undefined;
        if (!event.data.pair) {
          fail();
          return;
        }
        pair = event.data.pair;
        key = keyOf(programs);
        const [a, b] = pair;
        if (!a.peak || !b.peak) {
          input('match').checked = false;
          player.match(false);
        }
        input('seek').max = String(x.length / fs);
        player.set(a.output, {
          output: b.output,
          inputPeak: a.peak,
          outputPeak: b.peak,
          inputRms: a.rms,
          outputRms: b.rms,
        });
        player.choose(side);
        disable(false);
        input('match').disabled = !a.peak || !b.peak;
        paint();
        status();
      };
      engine.postMessage({ x, maps: programs });
    } catch {
      if (ticket === revision) fail();
    }
  }
  function safe(p: Promise<void>) {
    p.catch(() => {
      player.pause();
      put('listen-note', '浏览器无法播放，请检查音频输出后重试。');
    });
  }
  btn('retry').onclick = () => void build();
  btn('play').onclick = () => {
    if (player.playing()) player.pause();
    else safe(player.play());
  };
  btn('stop').onclick = () => player.pause(true);
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        side = i;
        player.choose(side);
        status();
      }),
  );
  let resume = false;
  input('seek').oninput = () => {
    const time = input('seek').value;
    if (player.playing()) {
      resume = true;
      player.pause();
    }
    input('seek').value = time;
    put('time', Number(time).toFixed(2) + ' s');
  };
  input('seek').onchange = () => {
    const active = resume;
    resume = false;
    safe(
      player.seek(Number(input('seek').value)).then(() => {
        if (active && showing) return player.play();
      }),
    );
  };
  input('match').onchange = () => {
    if (pair?.every((p) => p.peak)) {
      player.match(input('match').checked);
    } else input('match').checked = false;
    status();
  };
  input('loop').onchange = () => safe(player.loop(input('loop').checked));
  return {
    enter(a: Program, b: Program) {
      showing = true;
      programs = structuredClone([a, b]);
      if (pair && key === keyOf(programs)) {
        paint();
        status();
      } else void build();
    },
    leave() {
      if (!showing) return;
      showing = false;
      resume = false;
      revision++;
      worker?.terminate();
      worker = undefined;
      player.pause();
    },
  };
}
