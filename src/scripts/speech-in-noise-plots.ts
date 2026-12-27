import {
  confusion,
  curvePoints,
  fit,
  maskerKeys,
  noises,
  phaseKeys,
  phases,
  probability,
  sets,
  summarize,
  track,
  adaptive,
  nextTrial,
  type Run,
  type Config,
} from '../lib/speech-in-noise';
import type { Stimulus } from '../lib/speech-in-noise-audio';
import { range } from '../lib/studio/core';
import { element, table, plot } from './research-plot';

export function wave(canvas: HTMLCanvasElement, stim: Stimulus, words: string) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = w * scale;
  canvas.height = h * scale;
  const g = canvas.getContext('2d')!;
  g.scale(scale, scale);
  g.font = '12px system-ui';
  g.textAlign = 'center';
  const pos = (t: number) => (w * t) / 3.76;
  for (let i = 0; i <= 7; i++) {
    const x = pos(i / 2);
    g.fillStyle = '#ffffff20';
    g.fillRect(x, 5, 1, h - 30);
    g.fillStyle = '#bdcee6';
    if (w > 340 || i % 2 === 0) g.fillText(String(i / 2), x || 6, h - 6);
  }
  g.fillText('s', w - 4, h - 6);
  [...words].forEach((v, i) => {
    const x = pos(0.2 + i * 1.12);
    g.fillStyle = '#71efcf0d';
    g.fillRect(x, 8, pos(1.12) - 2, h - 34);
    g.fillStyle = '#b3ffeb';
    g.font = 'bold 19px system-ui';
    g.fillText(v, x + pos(0.56), 28);
  });
  const peak = (samples: Float32Array) => samples.reduce((highest, v) => Math.max(highest, Math.abs(v)), 0);
  const factor = ((h - 60) * 0.23) / Math.max(peak(stim.speech), peak(stim.masker), 1e-6);
  [stim.speech, stim.masker].forEach((samples, j) => {
    const center = 34 + (h - 59) * (0.25 + j * 0.5);
    g.fillStyle = '#ffffff45';
    g.fillRect(0, center, w, 1);
    g.fillStyle = j ? '#ffbf8c' : '#71efcf';
    for (let x = 0; x < w; x++) {
      let lo = 0,
        hi = 0;
      for (let i = Math.floor((x * samples.length) / w); i < Math.floor(((x + 1) * samples.length) / w); i++) {
        lo = Math.min(lo, samples[i]);
        hi = Math.max(hi, samples[i]);
      }
      g.fillRect(x, center - hi * factor, 1, Math.max(0.5, (hi - lo) * factor));
    }
  });
}

export function settings(c: Config) {
  return [
    c.set === 'digits' ? '数字' : '生肖',
    c.mode === 'maskers' ? '三种背景' : noises[c.noise],
    c.mode === 'bild' ? '双耳交错' : phases[c.phase],
    (adaptive(c.mode) ? '起始 ' : c.mode === 'curve' ? '中心 ' : '') + c.snr + ' dB',
  ].join(' · ');
}

const pct = (a: number, b: number) => ((a * 100) / b).toFixed(1) + '%';
const thresholdText = (t: number | null) => (t === null ? '转折不足' : t.toFixed(1) + ' dB SNR');

function stairs(host: HTMLElement, { rows, config: c }: Run) {
  const list = (c.mode === 'bild' ? phaseKeys : [c.phase]).map((phase) => ({ phase, ...track(rows, phase) }));
  const x = range(Math.max(...list.map((t) => t.series.length)), (i) => i + 1);
  plot(host, {
    title: '阶梯轨迹 · 信噪比 (dB)',
    axis: '各条件内的组序号',
    x,
    bounds: [-24, 16],
    points: true,
    lines: list.map((t) => ({ name: phases[t.phase], data: t.series.map((r) => r.snr) })),
  });
  table(host, [
    ['双耳条件', '组数', '转折点 (dB)', 'SRT'],
    ...list.map((t) => [phases[t.phase], t.series.length, t.turns.join('、') || '—', thresholdText(t.threshold)]),
  ]);
  if (c.mode === 'bild') {
    const [a, b] = list.map((t) => t.threshold);
    element(
      host,
      'p',
      a === null || b === null
        ? '两条阶梯均需六次转折，目前无法计算 BILD。'
        : 'BILD = 同相 SRT − 反相 SRT = ' + (a - b).toFixed(1) + ' dB。正值表示本轮反相所需的信噪比更低。',
    );
  }
  element(host, 'p', '阶梯每次只看整组是否正确。每条曲线满六次转折后，取最后四次转折处信噪比的均值。');
}

function curve(host: HTMLElement, run: Run) {
  const pts = curvePoints(run),
    model = fit(run);
  const x = range(81, (i) => run.config.snr - 8 + i / 5);
  const observed = x.map((snr) => {
    const p = pts.find((p) => p.snr === snr);
    return p ? (100 * p.hits) / p.n : NaN;
  });
  plot(host, {
    title: '整组正确率 (%)',
    axis: '信噪比 (dB)',
    x,
    bounds: [0, 100],
    lines: [
      { name: '观察比例', data: observed, points: true },
      ...(model
        ? [{ name: 'Logistic 拟合', data: x.map((v) => 100 * probability(v, model.midpoint, model.width)) }]
        : []),
    ],
  });
  element(
    host,
    'p',
    model
      ? '拟合的 50% 点为 ' +
          model.midpoint.toFixed(1) +
          ' dB SNR。' +
          (model.width === 0.5 ? ' 斜率触及搜索边界，宜增加试次。' : ' 仅描述本轮作答。')
      : '暂不拟合。每档至少完成两组，正确率需从低于 50% 上升到高于 50%，并且拟合参数在有效范围内。可调整中心信噪比再试。',
  );
  table(host, [
    ['信噪比', '整组答对', '组数', '正确率'],
    ...pts.map((p) => [p.snr + ' dB', p.hits, p.n, pct(p.hits, p.n)]),
  ]);
}

function matrix(host: HTMLElement, run: Run) {
  const labels = [...sets[run.config.set]],
    counts = confusion(run);
  element(host, 'h3', '混淆矩阵 · 逐词计数');
  element(host, 'p', '每行是目标词，每列是所选答案。绿色对角线表示答对，橙色表示听混。汇总本轮所有条件。');
  const wrap = element(host, 'div', '', 'as-table sn-matrix');
  const grid = element(wrap, 'table');
  const head = element(element(grid, 'thead'), 'tr');
  for (const text of ['↓→', ...labels]) element(head, 'th', text);
  const body = element(grid, 'tbody');
  counts.forEach((row, i) => {
    const tr = element(body, 'tr');
    element(tr, 'th', labels[i]).scope = 'row';
    const sum = row.reduce((a, b) => a + b);
    row.forEach((n, j) => {
      const cell = element(tr, 'td', n ? String(n) : '·');
      if (n)
        cell.style.background =
          'rgba(' + (i === j ? '59,193,163,' : '255,161,72,') + (0.17 + (0.5 * n) / sum) + ')';
      cell.title = labels[i] + ' → ' + labels[j] + '，' + n + ' 次';
    });
  });
}

export function report(host: HTMLElement, run: Run) {
  const { rows, config: c } = run;
  const s = summarize(rows);
  element(
    host,
    'p',
    (run.source === 'demo' ? '模拟数据 · 假设模型' : '本人作答') +
      ' · ' +
      settings(c) +
      ' · 种子 ' +
      c.seed +
      (nextTrial(run) ? ' · 尚未完成' : ' · 已完成'),
  );
  const stats = element(host, 'div', '', 'sn-stats');
  for (const [title, text] of [
    ['已答组数', String(rows.length)],
    ['整组正确率', pct(s.groups, rows.length)],
    ['逐词正确率', pct(s.hits, rows.length * 3)],
  ]) {
    const item = element(stats, 'div', title);
    element(item, 'b', text);
  }
  if (s.estimate !== null && s.actual !== null)
    element(
      host,
      'p',
      '有自评的 ' +
        s.rated +
        ' 组中，平均每组估计听清 ' +
        s.estimate.toFixed(2) +
        ' 项，实际答对 ' +
        s.actual.toFixed(2) +
        ' 项。',
    );
  if (c.mode === 'curve') curve(host, run);
  if (adaptive(c.mode)) stairs(host, run);
  if (c.mode === 'maskers') {
    element(host, 'h3', '不同背景下的整组正确率');
    for (const noise of maskerKeys) {
      const sub = rows.filter((r) => r.noise === noise);
      const proportion = sub.length ? pct(summarize(sub).groups, sub.length) : '';
      const bar = element(host, 'div', '', 'as-stat');
      element(bar, 'span', noises[noise]);
      element(element(bar, 'div'), 'i').style.width = proportion || '0%';
      element(bar, 'output', proportion || '—');
    }
  }
  if (c.mode === 'fixed') {
    table(host, [
      ['正确位置数', '0 项', '1 项', '2 项', '3 项'],
      ['组数', ...range(4, (i) => rows.filter((r) => r.hits === i).length)],
    ]);
  }
  matrix(host, run);
  const details = element(host, 'details');
  element(details, 'summary', '逐组答案与条件');
  table(details, [
    ['组', '背景', '双耳', 'dB SNR', '目标', '回答', '正确项', '自评', '转折'],
    ...rows.map((r, i) => [
      i + 1,
      noises[r.noise],
      phases[r.phase],
      r.snr,
      r.target,
      r.answer,
      r.hits,
      r.perceived ?? '—',
      r.reversal ? '是' : '—',
    ]),
  ]);
}
