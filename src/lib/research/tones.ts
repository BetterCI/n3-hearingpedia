import { vowel } from '../studio/phonetics.ts';
import { axis, join, crossing, percent, vector, type Task, type Lesson, type Knob, type View } from './common.ts';

const step: Knob = ['连续体位置', 0, 6, 1, 3, '级'];
const duration: Knob = ['元音时长', 250, 700, 50, 400, 'ms'];
const voice: Knob = ['基频起点', 145, 230, 5, 180, 'Hz'];
const formant: Knob = ['元音', 0, 2, 1, 0, '', ['a', 'i', 'u']];
const levels = () => axis(7, 0, 6);
const ref: [string, string] = ['普通话汉语声调', 'mandarin-lexical-tone'];
const toneStudy: [string, string] = ['普通话二声、三声的基频线索与说话人归一化', 'https://pubmed.ncbi.nlm.nih.gov/9301064/'];

// Time is normalized to syllable duration. The endpoints are illustrative synthetic vowels.
export function trajectory(depth: number, turn: number, f0: number, end: number) {
  return axis(81, 0, 1).map((t) => {
    const low = f0 * (1 - depth / 100),
      last = f0 * end;
    return t <= turn ? f0 + ((low - f0) * t) / turn : low + ((last - low) * (t - turn)) / (1 - turn);
  });
}
export function path(x: number, f0: number) {
  const w = x / 6;
  return trajectory(6 + 26 * w, 0.18 + 0.37 * w, f0, 1.38 - 0.27 * w);
}
function say(p: number[], ms: number, v: number) {
  return vowel(p, [780, 300, 340][v], [1250, 2350, 850][v], ms / 1000);
}
const contour = (p: number[], x: number) => say(path(x, p[2]), p[1], p[3]);
function chart(
  curves: [string, number[]][],
  ms: number,
  readout: string,
  note: string,
  sounds: View['sounds'],
): View {
  return {
    charts: [
      {
        title: '基频轨迹 · Hz',
        axis: '时间 / ms',
        x: axis(81, 0, ms),
        lines: curves.map(([name, data]) => ({ name, data })),
      },
    ],
    readout,
    note,
    sounds,
  };
}
const binary: Task = {
  factor: '连续体级别',
  levels,
  variants: 1,
  prompt: '更像二声还是三声？',
  labels: ['二声', '三声'],
  plan: '固定元音、起点和时长。7 级刺激各自重复，按第一印象选择。结果显示三声报告率。',
  correct: () => null,
  stimulus: (p, t) => contour(p, t.level),
  example: (_, t, r) => +(r() < 1 / (1 + Math.exp((3.2 - t.level) * 1.5))),
  interpret: (_, stats) => {
    const at = crossing(stats);
    if (stats.some((s) => s.n < 3)) return '每级至少完成 3 次再显示交点。此下限仅为教学设置，不能保证估计精度。';
    if (at === null) return '三声报告率未从低于 50% 到高于 50% 形成唯一交点，暂不报告边界。';
    const a = stats[Math.max(0, Math.ceil(at) - 1)],
      b = stats[Math.min(stats.length - 1, Math.floor(at) + 1)];
    return (
      '线性插值的 50% 交点约为第 ' +
      at.toFixed(2) +
      ' 级，邻近斜率 ' +
      ((100 * (b.proportion! - a.proportion!)) / (b.x - a.x)).toFixed(1) +
      ' 个百分点 / 级。仅描述本轮，短序列的估计可能不稳定。'
    );
  },
};
const abx: Task = {
  ...binary,
  factor: '配对中点 / 级',
  levels: (p) => vector(7 - p[4], (i) => i + p[4] / 2),
  variants: 4,
  labels: ['A · 第一段', 'B · 第二段'],
  prompt: '第三段 X 与前两段中的哪一段相同？',
  plan: '固定配对跨度，遍历所有可用刺激对。每对平衡 A/B 顺序和 X 的位置，段间隔 260 ms。每轮每对 4 次。',
  correct: (_, t) => t.variant % 2,
  stimulus: (p, t) => {
    const half = p[4] / 2;
    const pair = [contour(p, t.level - half), contour(p, t.level + half)];
    if (t.variant >= 2) pair.reverse();
    return join([pair[0], pair[1], pair[t.variant % 2]], 260);
  },
  example: (p, t, r) =>
    r() < 0.55 + 0.05 * p[4] + 0.19 * Math.exp(-((t.level - 3) ** 2)) ? t.variant % 2 : 1 - (t.variant % 2),
  interpret: (_, stats) =>
    '按每对的中点比较区辨正确率。有 ' +
    stats.filter((x) => x.n).length +
    ' 对产生记录。X 为原样重复，短时声学匹配也可能帮助作答。',
};
export const lessons: Lesson[] = [
  {
    id: 'identify',
    reading: toneStudy,
    title: '二声与三声',
    question: '从上升到降升，你在哪一级改变判断？',
    ref,
    knobs: [step, duration, voice, formant],
    presets: [
      ['二声端', [0, 400, 180, 0]],
      ['中间', [3, 400, 180, 0]],
      ['三声端', [6, 400, 180, 0]],
    ],
    guide: '先听两个端点，再听中间级。最低点的深度、位置和终点同时变化。每级至少完成 3 次后可查看本轮的描述性边界。单凭交点无法证明范畴感知。',
    task: { ...binary, defaultReps: 5 },
    view: (p) =>
      chart(
        [
          ['二声端', path(0, p[2])],
          ['三声端', path(6, p[2])],
          ['当前', path(p[0], p[2])],
        ],
        p[1],
        '第 ' +
          p[0] +
          ' 级 · 最低约 ' +
          Math.round(Math.min(...path(p[0], p[2]))) +
          ' Hz · 终点 ' +
          path(p[0], p[2]).at(-1)!.toFixed(0) +
          ' Hz',
        '合成元音按数字有效值归一，未校准声压与响度。忽略辅音、声门化与语流变调。端点仅供本练习使用。',
        { 当前: contour(p, p[0]), 二声端: contour(p, 0), 三声端: contour(p, 6) },
      ),
  },
  {
    id: 'abx',
    title: 'ABX 区辨',
    question: '相同步长的两段声调，总是一样容易分辨吗？',
    ref: ['语音感知', 'speech-perception'],
    knobs: [['配对起点', 0, 3, 1, 2, '级'], duration, voice, formant, ['配对跨度', 1, 3, 1, 2, '级']],
    presets: [
      ['窄跨度', [2, 400, 180, 0, 1]],
      ['宽跨度', [2, 400, 180, 0, 3]],
    ],
    task: abx,
    guide: '先分听 A、B 两端，再听三段。探索时 X 固定等于 A，正式实验对 X 和配对顺序做平衡。',
    view: (p) =>
      chart(
        [
          ['A', path(p[0], p[2])],
          ['B', path(p[0] + p[4], p[2])],
        ],
        p[1],
        '第 ' + p[0] + ' 与 ' + (p[0] + p[4]) + ' 级 · 间隔 260 ms',
        '比较相邻与跨级的刺激对，避免只凭一次答对判断类别边界。',
        {
          'A · B · X': abx.stimulus(p, { level: p[0] + p[4] / 2, variant: 0, seed: 1 }),
          A: contour(p, p[0]),
          B: contour(p, p[0] + p[4]),
        },
      ),
  },
  {
    id: 'cues',
    reading: toneStudy,
    title: '声学线索交互',
    question: '最低点出现得更晚，还是下降得更深？',
    ref,
    knobs: [['拐点位置', 15, 65, 5, 40, '%'], ['下降深度', 4, 36, 2, 18, '%'], voice, duration],
    presets: [
      ['早而深', [20, 32, 180, 400]],
      ['晚而浅', [55, 8, 180, 400]],
    ],
    guide: '让两个线索给出不同提示。正式实验用三个拐点和三个深度交叉组合，比较各条件的三声报告率。',
    view: ([x, d, f, m]) =>
      chart(
        [
          ['参考', trajectory(18, 0.4, f, 1.22)],
          ['当前', trajectory(d, x / 100, f, 1.22)],
        ],
        m,
        '最低点 ' + Math.round((x * m) / 100) + ' ms · ' + Math.round((1 - d / 100) * f) + ' Hz',
        '终点固定在起点的 1.22 倍，报告差异是线索效应的描述量。',
        { 当前: say(trajectory(d, x / 100, f, 1.22), m, 0), 参考: say(trajectory(18, 0.4, f, 1.22), m, 0) },
      ),
    task: {
      ...binary,
      factor: '拐点位置 / %',
      levels: () => [20, 40, 55],
      variants: 3,
      variantLabels: ['深度 8%', '深度 18%', '深度 32%'],
      plan: '拐点 20%、40%、55% 与下降深度 8%、18%、32% 交叉，变体编号依次为 0、1、2。固定时长、起点和终点。',
      stimulus: (p, t) => say(trajectory([8, 18, 32][t.variant], t.level / 100, p[2], 1.22), p[3], 0),
      example: (_, t, r) => +(r() < 1 / (1 + Math.exp(3.6 - t.level * 0.06 - t.variant * 1.3))),
      interpret: (s) =>
        '按下降深度分组的三声报告率为 ' +
        [8, 18, 32]
          .map((d, j) => {
            const a = s.rows.filter((r) => r.variant === j);
            return d + '% 深度 ' + percent(a.length ? a.filter((r) => r.choice === 1).length / a.length : null);
          })
          .join('，') +
        '。对照各拐点下的分组结果。这里未拟合线索权重。',
    },
  },
  {
    id: 'register',
    reading: ['声调归一化中的一般知觉因素', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2806435/'],
    title: '前导音与语境',
    question: '先听不同高度的前导音，同一个目标会怎么听？',
    ref: ['音高感知', 'pitch-perception'],
    knobs: [['前导基频', 110, 270, 10, 180, 'Hz'], step, duration],
    presets: [
      ['低前导', [120, 3, 400]],
      ['高前导', [250, 3, 400]],
    ],
    guide: '最后一段始终相同。比较不同高度的平调前导音之后，你的分类有没有变化。',
    view: ([x, k, m]) => {
      const a = say(path(k, 180), m, 0),
        b = say([x, x], 350, 0);
      return chart(
        [
          ['目标', path(k, 180)],
          ['前导高度', vector(81, () => x)],
        ],
        m,
        '前导 350 ms · 静音 200 ms · 目标 ' + m + ' ms',
        '虚拟同元音语境，水平线只表示前导基频。此练习未模拟完整说话人特征。',
        { 前导与目标: join([b, a], 200), 仅目标: a },
      );
    },
    task: {
      ...binary,
      factor: '前导基频 / Hz',
      levels: () => [120, 180, 250],
      plan: '只改变前导基频，判断后一段。目标级别和时长沿用探索设置。',
      stimulus: (p, t) => join([say([t.level, t.level], 350, 0), say(path(p[1], 180), p[2], 0)], 200),
      example: (_, t, r) => +(r() < 0.25 + (t.level - 120) * 0.003),
      interpret: () => '各前导条件的目标音完全一致，比较第二项的报告率。',
    },
  },
];
