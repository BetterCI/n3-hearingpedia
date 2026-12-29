import { getLab } from '../lib/history-labs/index';
import { decode, initial, settings } from '../lib/history-labs/core';
import {
  csv,
  chart,
  display,
  describe,
  limits,
  reading,
  metrics,
  rows,
  valueText,
  nearest,
} from '../lib/history-labs/view';

export function start() {
  const root = document.querySelector<HTMLElement>('[data-lab]')!;
  const $ = <E extends HTMLElement = HTMLElement>(s: string) => root.querySelector<E>(s)!;
  const m = getLab(root.dataset.lab!),
    L = document.documentElement.lang === 'en' ? 1 : 0;
  const t = (zh: string, en: string) => (L ? en : zh);
  const args = new URLSearchParams(location.search);
  let av = decode(m, args.get('a'), 'a'),
    bv = decode(m, args.get('b'), 'b'),
    a = m.run(av),
    b = m.run(bv);
  const controls = Array.from(root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-param]'));
  const chartNode = root.querySelector<SVGSVGElement>('#live-graph')!;
  const probe = $<HTMLInputElement>('#lab-probe'),
    table = $<HTMLDetailsElement>('#data');
  const say = (s: string) => {
    $('#lab-msg').textContent = s;
  };
  function url() {
    const next = new URL(location.href);
    for (const [id, v] of [
      ['a', av],
      ['b', bv],
    ] as const) {
      if (v.join() === initial(m, id).join()) next.searchParams.delete(id);
      else next.searchParams.set(id, v.join());
    }
    return next.href;
  }
  function save() {
    if (url() !== location.href)
      try {
        history.replaceState(history.state, '', url());
      } catch {
        say(t('地址未更新，可复制对照链接。', 'Address unchanged. Copy the comparison link instead.'));
      }
  }
  function inspect() {
    const i = +probe.value;
    chartNode.innerHTML = chart(m, a, b, i);
    const info = reading(m, a, b, i);
    $('#lab-reading').textContent = info;
    probe.setAttribute('aria-valuetext', info);
  }
  function updateTable() {
    if (table.open) $('tbody').innerHTML = rows(m, a, b);
  }
  table.ontoggle = updateTable;
  function draw() {
    stop();
    say('');
    a = m.run(av);
    b = m.run(bv);
    controls.forEach((el, i) => {
      el.value = String(bv[i]);
      if (el instanceof HTMLInputElement) {
        const text = valueText(m.controls[i], bv[i], L);
        el.setAttribute('aria-valuetext', text);
        $(`[data-value="${i}"]`).textContent = text;
      }
    });
    $('#lab-ref').textContent = describe(m, av, L);
    const { low, high } = limits(a, b);
    $('.lab-low').textContent = display(low);
    $('.lab-high').textContent = display(high);
    $('#lab-metrics').innerHTML = metrics(a, b, L);
    if (b.mark !== undefined) probe.value = String(b.mark);
    inspect();
    updateTable();
  }
  controls.forEach((el) => {
    el.oninput = () => {
      bv = settings(
        m,
        controls.map((x) => Number(x.value)),
      );
      draw();
    };
    el.onchange = save;
  });
  probe.oninput = inspect;
  chartNode.addEventListener('click', (e) => {
    const rect = chartNode.getBoundingClientRect();
    probe.value = String(nearest(m, b.series.length, (e.clientX - rect.left) / rect.width));
    inspect();
  });
  $('#lab-pin').onclick = () => {
    av = [...bv];
    draw();
    save();
    say(t('A 已保存。调整 B 与它比较。', 'A saved. Change B to compare.'));
  };
  $('#lab-swap').onclick = () => {
    [av, bv] = [bv, av];
    draw();
    save();
  };
  $('#lab-reset').onclick = () => {
    av = initial(m, 'a');
    bv = initial(m, 'b');
    probe.value = String(Math.floor(b.series.length / 2));
    cover(false);
    draw();
    save();
    say(t('已恢复初始对照。', 'Initial comparison restored.'));
  };
  $('#lab-export').onclick = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv(m, av, bv, L)], { type: 'text/csv;charset=utf-8' }));
    link.download = 'hearing-' + m.key + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  };
  $('#lab-copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(url());
      say(t('已复制对照链接。', 'Comparison link copied.'));
    } catch {
      say(url());
    }
  };
  const toggle = $('#lab-cover');
  function cover(hide: boolean) {
    toggle.textContent = hide ? t('揭示结果', 'Reveal results') : t('隐藏结果', 'Hide results');
    toggle.setAttribute('aria-pressed', String(hide));
    $('#lab-visual').hidden = hide;
    $('.lab-veil').hidden = !hide;
    table.hidden = hide;
    $('#evidence').hidden = hide;
    if (hide) table.open = false;
  }
  toggle.onclick = () => cover(!$('#lab-visual').hidden);
  $('#lab-uncover').onclick = () => {
    cover(false);
    toggle.focus({ preventScroll: true });
  };
  $('#lab-full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      say(t('可用浏览器全屏。', 'Use browser full screen.'));
    }
  };
  document.addEventListener(
    'fullscreenchange',
    () =>
      ($('#lab-full').textContent = document.fullscreenElement
        ? t('退出全屏', 'Exit full screen')
        : t('全屏', 'Full screen')),
  );
  let context: AudioContext | undefined,
    node: AudioBufferSourceNode | undefined,
    volume: GainNode | undefined;
  let word: Float32Array | undefined,
    ticket = 0,
    request: AbortController | undefined;
  const dial = $<HTMLInputElement>('#lab-gain');
  function stop() {
    ticket++;
    request?.abort();
    request = undefined;
    if (node) {
      node.onended = null;
      node.stop();
      node.disconnect();
      node = undefined;
    }
    if (m.audio) {
      $('#lab-sound').textContent = '';
      root.querySelectorAll('[data-hear]').forEach((el) => el.setAttribute('aria-pressed', 'false'));
    }
  }
  if (m.audio) {
    const message = $('#lab-sound');
    dial.oninput = () => {
      $('#lab-level').textContent = dial.value + '%';
      if (volume && context) volume.gain.setTargetAtTime(+dial.value / 100, context.currentTime, 0.01);
    };
    $('#lab-stop').onclick = stop;
    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-hear]'))
      btn.onclick = async () => {
        stop();
        const token = ticket;
        btn.setAttribute('aria-pressed', 'true');
        message.textContent = t('准备中…', 'Preparing…');
        try {
          if (!context) {
            context = new AudioContext();
            volume = context.createGain();
            volume.connect(context.destination);
          }
          volume!.gain.value = +dial.value / 100;
          await context.resume();
          if (token !== ticket) return;
          const dsp = await import('../lib/history-labs/audio');
          if (token !== ticket) return;
          if (m.audio === 'speech' && !word) {
            request = new AbortController();
            const response = await fetch(root.dataset.word!, { signal: request.signal });
            if (!response.ok) throw Error('Missing speech bank');
            const buffer = await response.arrayBuffer();
            if (token !== ticket) return;
            word = dsp.readWord(buffer);
          }
          const which = btn.dataset.hear;
          const samples = dsp.stimulus(m, which === 'a' ? av : bv, word, which === 'original');
          const buffer = context.createBuffer(samples.length, samples[0].length, dsp.rate);
          samples.forEach((s, i) => buffer.getChannelData(i).set(s));
          node = context.createBufferSource();
          node.buffer = buffer;
          node.connect(volume!);
          node.onended = () => {
            if (token === ticket) {
              stop();
              message.textContent = t('播放完毕', 'Finished');
            }
          };
          node.start();
          message.textContent = t('正在播放', 'Playing');
        } catch {
          if (token === ticket) {
            stop();
            message.textContent = t(
              '无法播放。仍可读图和比较数据。',
              'Audio unavailable. Compare the plot and data.',
            );
          }
        }
      };
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      stop();
      cover(false);
    }
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) draw();
  });
  draw();
  root.querySelectorAll<HTMLElement>('[data-js]').forEach((el) => (el.hidden = false));
  $('#lab-fallback').hidden = true;
  root.dataset.live = 'true';
}
