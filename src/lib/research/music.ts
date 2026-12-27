import { fs, gate, random, signal, sine, level } from '../studio/core.ts';
import { axis, join, vector, percent, type View, type Task, type Lesson, type Knob } from './common.ts';
// Short synthetic perceptual probes, no recorded songs or excerpts.
const hz = (f: number, cents: number) => f * 2 ** (cents / 1200);
function sound(f: number, ms: number, partials = 1) {
  return level(
    signal(Math.round((ms * fs) / 1000), (i) => {
      const t = i / fs;
      let y = 0;
      for (let k = 1; k <= partials; k++) y += sine(k * f, t) / k;
      return gate(t, ms / 1000, 0.014) * y;
    }),
  );
}
const series = (seq: number[], ms = 140, partials = 1) =>
  join(
    seq.map((f) => sound(f, ms, partials)),
    50,
  );
function pair(a: number[], b: number[], readout: string, note: string, rich = 1): View {
  const x = series(a),
    y = series(b, 140, rich);
  return {
    charts: [
      {
        title: '音高轨迹 · Hz',
        axis: '音的序号',
        x: axis(a.length, 1, a.length),
        points: true,
        lines: [
          { name: '第一组', data: a },
          { name: '第二组', data: b },
        ],
      },
    ],
    sounds: { 两组对照: join([x, y], 370), 第一组: x, 第二组: y },
    readout,
    note,
  };
}
const timbre: Knob = ['第二组音色', 0, 1, 1, 0, '', ['纯音', '四谐波']];
const flip: Knob = ['第二组轮廓', 0, 1, 1, 1, '', ['保持', '改变一步']];
export function contours(base: number, step: number, shift: number, change: boolean, seed: number) {
  const rand = random(seed);
  let first = base;
  const which = Math.floor(rand() * 4);
  const a = [first],
    b = [hz(base, shift * 100)];
  for (let j = 0; j < 4; j++) {
    const sign = rand() < 0.5 ? -1 : 1,
      d = sign * step * (0.85 + rand() * 0.3);
    first = hz(first, d);
    a.push(first);
    b.push(hz(b[j], change && which === j ? -d : d));
  }
  return [a, b];
}
const contourTask: Task = {
  factor: '起始移调 / 半音',
  levels: () => [0, 3, 6],
  variants: 2,
  prompt: '两组音的升降方向逐步相同吗？',
  labels: ['相同', '有变化'],
  plan: '每次随机生成一组五音探针。第二组整体移高，每一步方向全部保留或仅翻转一步。忽略音区，比较升降次序。',
  stimulus: (p, t) => {
    const [a, b] = contours(310, p[0], t.level, !!t.variant, t.seed);
    return join([series(a), series(b, 140, p[2] ? 4 : 1)], 370);
  },
  correct: (_, t) => t.variant,
  example: (_, t, r) => (r() < 0.91 - t.level * 0.035 ? t.variant : 1 - t.variant),
  interpret: (_, stats) =>
    '未移调与移高六个半音条件下，方向判断正确率为 ' +
    percent(stats[0].proportion) +
    ' 和 ' +
    percent(stats[2].proportion) +
    '。',
};
export function intervals(f: number, span: number, delta: number, shift: number) {
  const g = hz(f, shift * 100);
  return [
    [f, hz(f, span * 100)],
    [g, hz(g, span * 100 + delta)],
  ];
}
export function pulse(period: number, delta: number) {
  const times = vector(7, (i) => i * period + (i === 4 ? delta : 0));
  const wave = new Float32Array(Math.round(((6 * period + 100) * fs) / 1000));
  const click = sound(1150, 42);
  for (const t of times) wave.set(click, Math.round((t * fs) / 1000));
  return { times, wave };
}
export function chord(base: number, offset: number, rich: number) {
  const a = sound(base, 560, rich),
    b = sound(hz(base * 1.5, offset), 560, rich);
  return { a, b, mix: a.map((x, i) => (x + b[i]) / 2) };
}
const choose: Task = {
  ...contourTask,
  factor: '偏移 / 音分',
  levels: () => [5, 15, 30, 60],
  labels: ['第一组', '第二组'],
  prompt: '哪一组的音程更宽？',
  plan: '两组都是向上音程，变体 0 加宽第一组，变体 1 加宽第二组。起始音的差值固定。',
  stimulus: (p, t) => {
    const [a, b] = intervals(p[0], p[1], t.level, p[3]);
    if (!t.variant) {
      a[1] = hz(a[1], t.level);
      b[1] = hz(b[1], -t.level);
    }
    return join([series(a, 240), series(b, 240)], 400);
  },
  example: (_, t, r) => (r() < 0.52 + 0.44 * (1 - Math.exp(-t.level / 24)) ? t.variant : 1 - t.variant),
  interpret: () => '先比较两组的频率比，避免只比较末音的绝对频率。每个条件两种顺序均衡。',
};
function motif(count: number, stable: boolean, seed: number) {
  const r = random(seed);
  const first = 320 + Math.floor(r() * 120);
  const second = first * (r() < 0.5 ? 0.77 : 1.27);
  const seq = vector(count * 2 + 2, (i) => (i % 2 ? second : first));
  if (!stable) seq[seq.length - 1] = first;
  return seq;
}
export const lessons: Lesson[] = [
  {
    id: 'contour',
    reading: ['移调后音高与调性对旋律相似性判断的影响', 'https://pubmed.ncbi.nlm.nih.gov/8961835/'],
    title: '旋律轮廓',
    question: '整体移高之后，升降的方向还一样吗？',
    ref: ['音乐感知', 'music-perception'],
    knobs: [['步幅中心', 70, 310, 20, 170, '音分'], ['起始移调', 0, 6, 1, 3, '半音'], timbre, flip],
    presets: [
      ['保持轮廓', [170, 3, 0, 0]],
      ['改变一步', [170, 3, 0, 1]],
      ['换音色', [170, 3, 1, 0]],
    ],
    guide: '听两组五音短序列。忽略第二组的起始高度，依次比较四步是上行还是下行。切换音色，观察判断是否改变。',
    view: ([d, k, v, c], seed) => {
      const [a, b] = contours(310, d, k, !!c, seed);
      return pair(
        a,
        b,
        '起点相隔 ' + k + ' 半音 · ' + (c ? '一步方向改变' : '方向完全相同'),
        '图中连线标记声音次序，音符之间为静音。序列由固定随机种子生成。',
        v ? 4 : 1,
      );
    },
    task: contourTask,
  },
  {
    id: 'interval',
    title: '音程大小',
    question: '起音不同，哪一组上行音程更宽？',
    ref: ['音高感知', 'pitch-perception'],
    knobs: [
      ['参考起音', 220, 440, 10, 300, 'Hz'],
      ['参考音程', 1, 12, 1, 5, '半音'],
      ['额外跨度', 0, 80, 5, 30, '音分'],
      ['第二组起点', -4, 4, 1, -2, '半音'],
    ],
    presets: [
      ['相同音程', [300, 5, 0, -2]],
      ['加宽第二组', [300, 5, 60, -2]],
    ],
    guide: '先把额外跨度调至 0，听同一音程在不同音高上的效果，再尝试找出听得出的最小差异。',
    view: ([f, s, d, k]) => {
      const [a, b] = intervals(f, s, d, k);
      return pair(
        a,
        b,
        '两组跨度 ' + s * 100 + ' 与 ' + (s * 100 + d) + ' 音分',
        '音程以 1200 log₂(f₂ / f₁) 表示。探索模式始终给第二组增加额外跨度。',
      );
    },
    task: choose,
  },
  {
    id: 'beat',
    title: '节拍偏移',
    question: '第五拍提前或推迟多少，你才能察觉？',
    ref: ['音乐感知', 'music-perception'],
    knobs: [
      ['每拍间隔', 220, 500, 20, 340, 'ms'],
      ['第五拍偏移', -90, 90, 5, 35, 'ms'],
    ],
    presets: [
      ['提前', [340, -35]],
      ['等时', [340, 0]],
      ['延后', [340, 35]],
    ],
    guide: '七个短音只有第五拍可以移动。比较等时序列和偏移序列，留意第五拍前后的两段间隔。',
    view: ([period, delta]) => {
      const a = pulse(period, 0),
        b = pulse(period, delta);
      return {
        charts: [
          {
            title: '相邻拍间隔 · ms',
            axis: '到达第几拍',
            x: axis(6, 2, 7),
            lines: [
              { name: '等时', data: vector(6, () => period) },
              { name: '当前', data: vector(6, (i) => b.times[i + 1] - b.times[i]) },
            ],
          },
        ],
        sounds: { 当前: b.wave, 等时: a.wave },
        readout: '第 4–5 拍 ' + (period + delta) + ' ms · 第 5–6 拍 ' + (period - delta) + ' ms',
        note: '每个短音 42 ms。正式实验随机改变偏移方向，回答第五拍提前还是延后。',
      };
    },
    task: {
      ...choose,
      factor: '偏移绝对值 / ms',
      levels: () => [10, 25, 45, 80],
      labels: ['提前', '延后'],
      prompt: '第五拍比预期更早还是更晚？',
      plan: '固定节拍间隔，随机呈现四档偏移量。第五拍提前和延后次数相同。',
      stimulus: (p, t) => pulse(p[0], t.level * (t.variant ? 1 : -1)).wave,
      interpret: () => '每次偏移会同时改变两个相邻间隔，本练习没有测量敲击同步。',
    },
  },
  {
    id: 'harmony',
    title: '和声与融合',
    question: '两个音的部分谐波从重合到错开，融合感怎么变？',
    ref: ['谐波与谐波性', 'harmonicity'],
    knobs: [
      ['低音基频', 200, 400, 10, 260, 'Hz'],
      ['上声部偏移', -60, 60, 5, 15, '音分'],
      ['每声部谐波', 2, 8, 1, 5, '个'],
    ],
    presets: [
      ['频率比 3∶2', [260, 0, 5]],
      ['略微偏高', [260, 15, 5]],
      ['明显偏低', [260, -50, 5]],
    ],
    guide: '先单听两个声部，再同时播放。关注低音的第三谐波和高音的第二谐波，尝试减小两者的频率差。',
    view: ([f, d, k]) => {
      const a = chord(f, d, k),
        b = hz(f * 1.5, d);
      return {
        charts: [
          {
            title: '分音频率 · Hz',
            axis: '谐波序号',
            x: axis(k, 1, k),
            lines: [
              { name: '低音', data: vector(k, (i) => f * (i + 1)) },
              { name: '高音', data: vector(k, (i) => b * (i + 1)) },
            ],
          },
        ],
        readout:
          k < 3
            ? '低音缺少第三谐波 · 尝试增加谐波数'
            : '3 × 低音与 2 × 高音相差 ' + Math.abs(3 * f - 2 * b).toFixed(1) + ' Hz',
        sounds: { 同时: level(a.mix), 低音: a.a, 高音: a.b },
        note: '以 3∶2 为参考，混合后统一数字有效值。相同有效值不保证等响，拍频等线索也会影响主观报告。',
      };
    },
    task: {
      ...choose,
      factor: '上声部偏移 / 音分',
      levels: () => [-50, -15, 0, 15, 50],
      variants: 1,
      prompt: '两个声部听起来更像一个整体吗？',
      labels: ['分开', '融合'],
      plan: '以 3∶2 为中心，呈现五个偏移量。低音基频和谐波数保持不变。只统计主观报告。',
      correct: () => null,
      stimulus: (p, t) => level(chord(p[0], t.level, p[2]).mix),
      example: (_, t, r) => +(r() < 0.8 - Math.abs(t.level) * 0.01),
      interpret: () => '对称的偏移量也可能获得不同报告，本题无标准答案。',
    },
  },
  {
    id: 'expectation',
    title: '声音期待',
    question: '交替规律出现几次后，你开始期待下一个音？',
    ref: ['音乐感知', 'music-perception'],
    knobs: [
      ['前置音对', 1, 6, 1, 3, '组'],
      ['结尾', 0, 1, 1, 0, '', ['延续交替', '重复前音']],
    ],
    presets: [
      ['短序列', [1, 1]],
      ['长序列', [5, 1]],
    ],
    guide: '先听短序列，再增加前置交替次数。末音可能延续交替，也可能重复前一音。记录你的意外感。',
    view: ([n, j], seed) => {
      const seq = motif(n, !j, seed);
      return {
        charts: [
          {
            title: '音高序列 · Hz',
            axis: '序号',
            x: axis(seq.length, 1, seq.length),
            lines: [{ name: '当前频率', data: seq }],
            points: true,
          },
        ],
        readout: n + ' 组交替 · ' + (j ? '重复前音' : '延续交替'),
        sounds: { 完整序列: series(seq) },
        note: '只改变局部重复规律。练习反映对短序列的期待，不代表对音乐风格的熟悉程度。',
      };
    },
    task: {
      ...choose,
      factor: '前置音对数',
      variantLabels: ['延续交替', '重复前音'],
      levels: () => [1, 3, 5],
      prompt: '最后一个音让你感到意外吗？',
      labels: ['符合预期', '感到意外'],
      plan: '三个长度下，等量呈现延续与重复结尾。变体 0 延续，变体 1 重复。按主观体验回答。',
      stimulus: (_, t) => series(motif(t.level, !t.variant, t.seed)),
      correct: () => null,
      example: (_, t, r) => +(r() < (t.variant ? 0.45 + 0.08 * t.level : 0.22)),
      interpret: (s) =>
        '按结尾分组的意外报告率为 ' +
        ['延续', '重复']
          .map((name, i) => {
            const a = s.rows.filter((r) => r.variant === i);
            return name + ' ' + percent(a.length ? a.filter((r) => r.choice === 1).length / a.length : null);
          })
          .join('，') +
        '。',
    },
  },
];
