import { fs, random, gate, sine, signal } from '../studio/core.ts';
import {
  axis,
  vector,
  pip,
  join,
  percent,
  type Lesson,
  type Task,
  type Item,
  type View,
  type Params,
} from './common.ts';
const focusKnob: Lesson['knobs'][number] = ['注意声部', 0, 1, 1, 1, '', ['低音 450 Hz', '高音 1350 Hz']];
const gapKnob: Lesson['knobs'][number] = ['中断时长', 12, 108, 4, 44, 'ms'];
const gapState: Lesson['knobs'][number] = ['中断位置', 0, 1, 1, 1, '', ['另一声部', '指定声部']];
function trace(parts: [string, Float32Array][], x: Float32Array, heading: string, note: string): View {
  const n = Math.min(480, Math.floor(x.length / 100)),
    t = vector(n, (i) => (Math.floor(i * x.length / n) + Math.floor((i + 1) * x.length / n) - 1) / (2 * fs));
  const lines = parts.map(([name, w]) => ({
    name,
    data: vector(n, (i) => {
      const lo = Math.floor((i * w.length) / n),
        hi = Math.floor(((i + 1) * w.length) / n);
      let power = 0;
      for (let k = lo; k < hi; k++) power += w[k] ** 2;
      return Math.sqrt(power / (hi - lo));
    }),
  }));
  return {
    charts: [{ title: '短时有效值', x: t, axis: '时间 / s', lines }],
    readout: heading,
    note,
    sounds: { 完整刺激: x },
  };
}
export function focus(gap: number, target: number, present: boolean) {
  const freq = [450, 1350];
  const parts = freq.map((f, j) =>
    signal(0.6 * fs, (i) => {
      const t = i / fs;
      const drop = present ? target : 1 - target;
      return sine(f, t) * gate(t, 0.6) * (j === drop ? gate(Math.abs(t - 0.3) - gap / 2000, 1, 0.003) : 1);
    }),
  );
  return { parts, mix: parts[0].map((v, i) => v + parts[1][i]), cue: pip(freq[target], 130) };
}
export function sequence(p: Params, t: Item) {
  // Cross starting stream with both gap locations in every cue-change condition.
  const target = t.variant < 4 ? p[1] : 1 - p[1],
    second = t.level === 1 ? 1 - target : target;
  const a = focus(p[0], target, t.variant % 4 >= 2),
    b = focus(p[0], second, t.variant % 2 === 1);
  const cue = (k: number) => pip(k ? 1350 : 450, 120);
  return join([cue(target), a.mix, cue(second), b.mix], p[2]);
}
const classify: Task = {
  factor: '中断时长 / ms',
  levels: () => [12, 32, 64, 108],
  variants: 2,
  prompt: '指定声部有没有中断？',
  labels: ['没有', '有'],
  plan: '第一声提示注意低音或高音。随后两声同时呈现，其中一路必有中断。每个时长下，目标和干扰各中断一次。',
  correct: (_, t) => t.variant % 2,
  stimulus: (p, t) => {
    const a = focus(t.level, p[1], t.variant === 1);
    return join([a.cue, a.mix], 180);
  },
  example: (_, t, r) => (r() < 0.52 + 0.46 * (1 - Math.exp(-t.level / 34)) ? t.variant : 1 - t.variant),
  interpret: (_, stats) => {
    const sum = (k: 'hits' | 'targets' | 'alarms' | 'n') => stats.reduce((a, b) => a + b[k], 0);
    const n = sum('targets'),
      d = sum('n') - n;
    return (
      '命中 ' +
      sum('hits') +
      ' / ' +
      n +
      '，漏报 ' +
      (n - sum('hits')) +
      ' / ' +
      n +
      '，虚报 ' +
      sum('alarms') +
      ' / ' +
      d +
      '。总正确率相近时也要看错在何处。'
    );
  },
};
export function memory(n: number, len: number, match: boolean, seed: number) {
  const rand = random(seed),
    pool = [370, 510, 680, 900, 1190];
  const seq = vector(len - 1, () => pool[Math.floor(rand() * pool.length)]);
  const reference = seq[len - 1 - n],
    other = pool.filter((f) => f !== reference);
  seq.push(match ? reference : other[Math.floor(rand() * other.length)]);
  return seq;
}
const tones = (a: number[], gap: number) =>
  join(
    a.map((f) => pip(f, 140)),
    gap,
  );
const memoryTask: Task = {
  factor: '回溯步数 N',
  levels: () => [1, 2, 3],
  variants: 2,
  labels: ['不同', '相同'],
  prompt: '末音与向前数 N 步的声音相同吗？',
  plan: '每次只判断最后一个音，N 在播放前显示。音高从五个候选值抽取，各条件匹配与不匹配各半。序列长度与间隔沿用探索设置。',
  correct: (_, t) => t.variant,
  stimulus: (p, t) =>
    join([new Float32Array(Math.round(0.8 * fs)), tones(memory(t.level, p[1], !!t.variant, t.seed), p[2])], 0),
  example: (_, t, r) => (r() < 0.98 - 0.12 * t.level ? t.variant : 1 - t.variant),
  interpret: () => '这是序列末端的一次回溯判断。每个序列只收一次回答，与逐音连续作答的 N-back 有区别。',
};
export function delayed(gap: number, diff: number, change: boolean, f: number, mask: number) {
  const reference = pip(f, 220),
    probe = pip(change ? f * (1 + diff / 100) : f, 220);
  const middle = signal((fs * gap) / 1000, () => 0);
  if (mask) middle.set(pip(f * 1.7, 90), Math.floor((middle.length - fs * 0.09) / 2));
  return join([reference, middle, probe], 0);
}
export const lessons: Lesson[] = [
  {
    id: 'focus',
    title: '选择性注意',
    question: '两路声音重叠时，短暂停顿发生在哪一路？',
    ref: ['听觉注意', 'auditory-attention'],
    knobs: [gapKnob, focusKnob, gapState],
    presets: [
      ['目标中断', [44, 1, 1]],
      ['干扰中断', [44, 1, 0]],
    ],
    guide: '先单听目标与干扰，再听混合刺激。开头的单音提示要注意的频率。正式任务中的中断不会同时出现在两路。',
    view: ([gap, k, flag]) => {
      const a = focus(gap, k, !!flag),
        first = join([a.cue, a.mix], 180);
      const v = trace(
        [
          ['低音', a.parts[0]],
          ['高音', a.parts[1]],
        ],
        a.mix,
        (k ? '高音' : '低音') + '为目标 · ' + gap + ' ms 中断',
        '图中只显示提示音之后的混合段。两声部的中断位置均居中，两侧有 3 ms 渐变。',
      );
      v.sounds = { 提示与混合: first, 目标: a.parts[k], 干扰: a.parts[1 - k] };
      return v;
    },
    task: classify,
  },
  {
    id: 'switch',
    reading: ['不同时间模式间的听觉注意切换', 'https://pubmed.ncbi.nlm.nih.gov/28205053/'],
    title: '提示切换',
    question: '第二次提示换了声部，你还能跟上吗？',
    ref: ['听觉努力', 'listening-effort'],
    knobs: [
      gapKnob,
      ['首个提示（探索）', 0, 1, 1, 1, '', focusKnob[6]],
      ['各段间隔', 80, 400, 40, 160, 'ms'],
      ['第二次提示', 0, 1, 1, 1, '', ['保持', '切换']],
    ],
    presets: [
      ['保持', [44, 0, 160, 0]],
      ['切换', [44, 0, 160, 1]],
    ],
    guide: '每组先听单音提示，再听双音。注意两组中提示的声部，最后只回答第二组。对照提示保持和提示切换。',
    view: (p) => {
      const x = sequence(p, { level: p[3], variant: 1, seed: 0 });
      return trace(
        [['两组刺激', x]],
        x,
        '第二组目标 · ' + ((p[1] + p[3]) % 2 ? '高音' : '低音') + ' · 提示后 ' + p[2] + ' ms',
        '示例中的第二组目标有中断。正式实验平衡首个提示的音高与两组的中断位置。只记录第二组，无法确认第一组的实际注意方向。',
      );
    },
    task: {
      ...classify,
      factor: '提示变化（0 保持，1 切换）',
      levels: () => [0, 1],
      variants: 8,
      stimulus: sequence,
      prompt: '第二组中，刚提示的那个声部有中断吗？',
      plan: '只回答第二组。保持和切换各 8 次，分别平衡高低起始提示以及两组中断所在的声部。变体 0–3 从探索选定的声部开始，4–7 从另一声部开始。',
      example: (_, t, r) => (r() < 0.9 - 0.12 * t.level ? t.variant % 2 : 1 - (t.variant % 2)),
      interpret: (s) => {
        const correct = [0, 1].map((level) => s.rows.filter((r) => r.level === level && r.choice === r.key));
        if (s.rows.length !== s.items.length || correct.some((a) => !a.length))
          return '请完成全部平衡试次。两种条件都有正确回答时才比较正确试次的反应时。';
        const [stay, change] = correct.map((a) => a.reduce((sum, r) => sum + r.ms, 0) / a.length);
        return '正确试次平均反应时差（切换减保持）为 ' + Math.round(change - stay) +
          ' ms。上表包含全部作答。这里只观察提示变化，无法单独估计注意切换成本。';
      },
    },
  },
  {
    id: 'delay',
    title: '延迟匹配',
    question: '隔开一段时间，还能记住原来的音高吗？',
    ref: ['心理声学', 'psychoacoustics'],
    knobs: [
      ['保持间隔', 200, 2400, 100, 800, 'ms'],
      ['频率增量', 1, 12, 1, 4, '%'],
      ['中间插音', 0, 1, 1, 0, '', ['无', '有']],
    ],
    presets: [
      ['安静保持', [1000, 4, 0]],
      ['插入干扰', [1000, 4, 1]],
    ],
    guide: '比较第一声和最后一声，忽略中间的短音。先听变化示例，再与相同的对照比较。',
    view: ([g, d, m]) => {
      const x = delayed(g, d, true, 600, m);
      const v = trace(
        [['声音', x]],
        x,
        '600 → ' + Math.round(600 * (1 + d / 100)) + ' Hz · ' + g + ' ms 间隔',
        '正式任务的基准频率逐次变化，避免一直记住固定的频率。增量只向上。',
      );
      v.sounds = { 音高改变: x, 相同对照: delayed(g, d, false, 600, m) };
      return v;
    },
    task: {
      ...memoryTask,
      factor: '保持间隔 / ms',
      levels: () => [200, 800, 1600, 2400],
      prompt: '末音比第一声更高吗？',
      labels: ['相同', '更高'],
      plan: '每次基准音从 450–750 Hz 抽取，比较首尾音。改变间隔，保持增量和插音设置固定。',
      stimulus: (p, t) => delayed(t.level, p[1], !!t.variant, 450 + Math.floor(random(t.seed)() * 301), p[2]),
      example: (_, t, r) => (r() < 0.9 - t.level * 0.00008 ? t.variant : 1 - t.variant),
      interpret: (_, stats) =>
        '短、长间隔下的正确率分别为 ' + percent(stats[0].proportion) + '、' + percent(stats[3].proportion) + '。',
    },
  },
  {
    id: 'nback',
    title: '末音回溯 · N-back',
    question: '末音与它之前第 N 个音是否相同？',
    ref: ['心理学', 'psychology'],
    knobs: [
      ['回溯步数', 1, 3, 1, 2, '步'],
      ['序列长度', 5, 10, 1, 7, '个'],
      ['相邻静音', 60, 300, 20, 120, 'ms'],
      ['末音关系', 0, 1, 1, 1, '', ['不同', '相同']],
    ],
    presets: [
      ['1 步', [1, 7, 120, 1]],
      ['3 步', [3, 7, 120, 0]],
    ],
    guide: '以 2-back 为例，七个音就比较第 7 与第 5 个。探索模式可单听待比较的一对，再听完整序列。',
    view: ([n, len, g, m], seed) => {
      const seq = memory(n, len, !!m, seed);
      return {
        charts: [
          {
            title: '音高序列 · Hz',
            axis: '序号',
            x: axis(len, 1, len),
            lines: [{ name: '序列频率', data: seq }],
            points: true,
          },
        ],
        sounds: { 完整序列: tones(seq, g), 比较音对: tones([seq[len - 1 - n], seq.at(-1)!], g) },
        readout: '比较第 ' + (len - n) + ' 和第 ' + len + ' 个音 · ' + (m ? '相同' : '不同'),
        note: '连线表示次序，声音之间留有静音。正式实验每次重新生成序列。',
      };
    },
    task: { ...memoryTask, cue: (t) => '回溯 ' + t.level + ' 步 · 比较末音与前面第 ' + t.level + ' 个音' },
  },
];
