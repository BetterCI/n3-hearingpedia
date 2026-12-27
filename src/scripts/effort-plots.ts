import { pupilData, type PupilPlan } from '../lib/effort-pupil';
import {
  groups,
  conditions,
  cost,
  kind,
  roles,
  visualResult,
  type Run,
  type Condition,
} from '../lib/listening-effort';
import type { Stimulus } from '../lib/speech-in-noise-audio';
import { element, table } from './research-plot';

const colors = ['#71efcf', '#ffbf8c'];
function context(canvas: HTMLCanvasElement) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    s = window.devicePixelRatio || 1;
  canvas.width = w * s;
  canvas.height = h * s;
  const g = canvas.getContext('2d')!;
  g.scale(s, s);
  g.font = '12px system-ui';
  return { g, w, h };
}
export function waveforms(canvases: HTMLCanvasElement[], stimuli: Stimulus[]) {
  let peak = 0.00001;
  for (const s of stimuli)
    for (const track of [s.speech, s.masker]) for (const x of track) peak = Math.max(peak, Math.abs(x) * s.scale);
  stimuli.forEach((s, j) => {
    const { g, w, h } = context(canvases[j]);
    const H = h - 20;
    for (let i = 0; i < 4; i++) {
      const x = (w * i) / 3.76;
      g.fillStyle = '#ffffff20';
      g.fillRect(x, 2, 1, H);
      g.fillStyle = '#b7c6dc';
      g.fillText(i + ' s', x, h - 2);
    }
    [s.speech, s.masker].forEach((track, k) => {
      const center = H * (0.25 + k * 0.5);
      g.fillStyle = colors[k];
      for (let x = 0; x < w; x++) {
        let low = 0,
          high = 0;
        for (let i = Math.floor((x * track.length) / w); i < Math.floor(((x + 1) * track.length) / w); i++) {
          low = Math.min(low, track[i]);
          high = Math.max(high, track[i]);
        }
        const factor = (H * 0.25 * s.scale) / peak;
        g.fillRect(x, center - high * factor, 1, Math.max(0.65, (high - low) * factor));
      }
    });
  });
}

export function plotPupil(canvas: HTMLCanvasElement, host: HTMLElement, p: PupilPlan) {
  const data = pupilData(p);
  const { g, w, h } = context(canvas);
  const x = (t: number) => 40 + ((t + 1) * (w - 55)) / 6;
  (['raw', 'corrected'] as const).forEach((mode, index) => {
    const top = (index * h) / 2 + 26,
      bottom = ((index + 1) * h) / 2 - 25;
    const lo = index ? 0 : 2.8,
      hi = index ? 0.54 : 4.6;
    const y = (v: number) => bottom - ((v - lo) * (bottom - top)) / (hi - lo);
    g.textAlign = 'left';
    g.fillStyle = '#ebf3ff';
    g.fillText(index ? '减去各自基线后 · mm' : '瞳孔直径 · mm', 0, top - 10);
    g.fillStyle = '#ffffff16';
    g.fillRect(x(-1), top, x(0) - x(-1), bottom - top);
    g.fillStyle = '#aa88ff30';
    g.fillRect(x(data.from), top, x(data.to) - x(data.from), bottom - top);
    for (let i = -1; i <= 5; i++) {
      g.fillStyle = i === 0 ? '#ffffff99' : '#ffffff17';
      g.fillRect(x(i), top, 1, bottom - top);
      g.textAlign = 'center';
      g.fillStyle = '#c5d3ea';
      g.fillText(i + ' s', x(i), bottom + 17);
    }
    for (let j = 0; j <= 3; j++) {
      const v = lo + ((hi - lo) * j) / 3;
      g.fillStyle = '#ffffff23';
      g.fillRect(x(-1), y(v), x(5) - x(-1), 1);
      g.fillStyle = '#c5d3ea';
      g.textAlign = 'right';
      g.fillText(v.toFixed(index ? 2 : 1), 34, y(v) + 4);
    }
    conditions.forEach((c, k) => {
      g.beginPath();
      g.lineWidth = 2.6;
      g.strokeStyle = colors[k];
      g.setLineDash(k ? [6, 3] : []);
      let drawing = false;
      data[c][mode].forEach((v, i) => {
        if (v === null) {
          drawing = false;
          return;
        }
        const t = x(data.times[i]);
        if (drawing) g.lineTo(t, y(v));
        else g.moveTo(t, y(v));
        drawing = true;
      });
      g.stroke();
      g.setLineDash([]);
    });
  });
  host.replaceChildren();
  table(host, [
    ['模拟曲线', '基线 (mm)', '窗内平均变化 (mm)', '窗内最大变化 (mm)', '峰值时刻 (s)', '有效样本'],
    ...conditions.map((c) => {
      const s = data[c];
      return [
        c,
        s.baseline.toFixed(2),
        s.average.toFixed(3),
        s.peak.toFixed(3),
        s.at.toFixed(2),
        s.count + ' / 50',
      ];
    }),
  ]);
  element(
    host,
    'p',
    'B 的基线' +
      (p.offset === 0
        ? '与 A 相同'
        : '比 A ' + (p.offset > 0 ? '高' : '低') + Math.abs(p.offset).toFixed(2) + ' mm') +
      '。改变基线，观察下图中的变化量是否跟着改变。' +
      (p.blink ? '断线处为模拟眨眼，缺失值不参与统计。' : '切换分析窗，观察同一条曲线在不同时段的均值。'),
  );
}

const fmt = (x: number | null, unit = '') => (x === null ? '—' : x.toFixed(1) + unit);
const rate = (a: number, b: number) => (b ? a + '/' + b + ' · ' + fmt((100 * a) / b, '%') : '—');
const label = (c: Condition | null) => c ?? '基线';
const results = { hit: '正确', early: '抢答', wrong: '方向错', miss: '漏答' };
export function report(host: HTMLElement, run: Run) {
  const all = groups(run);
  const { task } = run.plan;
  const speech = all.filter((g) => g.total);
  const grid = element(host, 'div', '', 'le-chart-grid');
  function bars(name: string, values: [string, number | null, string][], max: number) {
    const card = element(grid, 'div', '', 'le-chart');
    element(card, 'h3', name);
    for (const [title, v, s] of values) {
      const row = element(card, 'div', '', 'le-bar');
      element(row, 'span', title);
      const bar = element(element(row, 'div'), 'i');
      bar.style.width = (v === null ? 0 : (v * 100) / max) + '%';
      bar.dataset.color = title[0];
      element(row, 'b', s);
    }
  }
  bars(
    '逐字正确率',
    speech.map((g) => [
      g.condition + (task === 'dual' ? (g.role === 'both' ? ' 双任务' : ' 单听') : ''),
      g.words / g.total,
      fmt((g.words * 100) / g.total, '%'),
    ]),
    1,
  );
  if (task === 'dual') {
    const baseline = all[0];
    const visual = all.filter((g) => g.visual);
    bars(
      '正确反应时中位数',
      visual.map((g) => [g.condition ? g.condition + ' 双任务' : '只看箭头', g.rt, fmt(g.rt, ' ms')]),
      1200,
    );
    const change = element(host, 'div', '', 'as-note');
    element(change, 'h3', '与单独看箭头相比');
    const summary = element(change, 'div');
    for (const g of all.filter((g) => g.role === 'both')) {
      const percent = cost(baseline.rt, g.rt);
      const lead = '条件 ' + g.condition + ' · ';
      if (percent === null || baseline.rt === null || g.rt === null) {
        element(summary, 'span', lead + '正确反应记录不足，暂时无法比较。');
      } else {
        const delta = g.rt - baseline.rt;
        const direction = delta === 0 ? '反应时相同' : (delta > 0 ? '慢 ' : '快 ') + fmt(Math.abs(delta), ' ms');
        element(
          summary,
          'span',
          lead + direction + '，相对成本 ' + (percent > 0 ? '+' : '') + fmt(percent, '%') + '。',
        );
      }
    }
    table(host, [
      ['条件', '逐字正确', '整组正确', '视觉正确', '抢答 / 错 / 漏', '反应时中位数', '相对成本'],
      ...all
        .filter((g) => g.n)
        .map((g) => [
          label(g.condition) + ' · ' + roles[g.role],
          rate(g.words, g.total),
          rate(g.groups, g.total / 3),
          rate(g.correct, g.visual),
          g.visual ? [g.early, g.wrong, g.missed].join(' / ') : '—',
          fmt(g.rt, ' ms'),
          g.role === 'both' ? fmt(cost(baseline.rt, g.rt), '%') : '—',
        ]),
    ]);
    element(
      host,
      'p',
      '先看加上箭头后，听对的数字有没有减少。再比较视觉正确率和反应时。成本为正表示比单独看箭头慢，缺少正确反应时用横线表示。' +
        (visual.length < 3 || visual.some((g) => g.correct < 3)
          ? '部分条件不足 3 次正确反应，结果很容易受单次作答影响。'
          : ''),
    );
  } else if (task === 'rating') {
    bars(
      '平均费力评分',
      speech.map((g) => [label(g.condition), g.rating, fmt(g.rating, ' / 10')]),
      10,
    );
    table(host, [
      ['条件', '逐字正确', '整组正确', '平均费力评分', '各组评分'],
      ...speech.map((g) => [
        label(g.condition),
        rate(g.words, g.total),
        rate(g.groups, g.total / 3),
        fmt(g.rating),
        g.rows.map((r) => r.rating).join('、'),
      ]),
    ]);
    element(host, 'p', '逐字正确率描述听对多少，评分描述当时的感受。先找找成绩相近的组，再比较评分。');
  } else {
    bars(
      '听对后仍能回忆的比例',
      speech.map((g) => [
        label(g.condition),
        g.eligible ? g.kept / g.eligible : null,
        g.eligible ? fmt((g.kept * 100) / g.eligible, '%') : '—',
      ]),
      1,
    );
    table(host, [
      ['条件', '逐字正确', '整组正确', '最初末位正确', '顺序回忆正确', '听对后回忆正确'],
      ...speech.map((g) => [
        label(g.condition),
        rate(g.words, g.total),
        rate(g.groups, g.total / 3),
        rate(g.eligible, g.remembered),
        rate(g.recalled, g.remembered),
        rate(g.kept, g.eligible),
      ]),
    ]);
    element(
      host,
      'p',
      '最后一列只统计最初听对末位的组。没有符合条件的组时显示横线。回忆还受记忆策略、重复和作答顺序影响。',
    );
  }
  const detail = element(host, 'details');
  element(detail, 'summary', '逐组核对答案与反应');
  table(detail, [
    [
      '组',
      '条件',
      '任务',
      '数字',
      '回答',
      ...(task === 'rating' ? ['评分'] : task === 'recall' ? ['末位回忆'] : ['箭头', '响应', '反应时', '结果']),
    ],
    ...run.rows.map((r, i) => {
      const res = visualResult(r);
      const arrow = (s?: string) => (s ? (s === 'left' ? '←' : '→') : '—');
      const extra =
        task === 'rating'
          ? [r.rating ?? '—']
          : task === 'recall'
            ? [r.recall || '—']
            : [
                arrow(r.cue?.side),
                arrow(r.press?.side),
                fmt(r.press?.ms ?? null, ' ms'),
                res ? results[res] : '—',
              ];
      return [i + 1, label(r.condition), roles[kind(r)], r.speech?.target ?? '—', r.answer || '—', ...extra];
    }),
  ]);
}
