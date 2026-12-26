import { fs, signal, gate, sine, level, random, clamp, gain, num, mean } from './core.ts';
import { quantile } from './methods.ts';

export const tasks = {
  'frequency-jnd': '哪段的频率更高？',
  psychometric: '哪段的频率更高？',
  detection: '噪声中有目标音吗？',
  gap: '哪段噪声中有短暂停顿？',
  'am-detection': '哪段纯音有幅度起伏？',
  'masking-time': '哪段中有目标纯音？',
  'loudness-match': '调节第二个音，记录听起来同样响的相对电平。',
};
export type Task = keyof typeof tasks;
export interface Setup {
  task: Task;
  count: number;
  choices: number;
  hz: number;
  difficulty: number;
  offset: number;
  reference: number;
}
export interface Row {
  trial: number;
  value: number;
  target: number;
  response: number;
  correct: number | null;
  seed: number;
}
export const unit = (task: Task) =>
  task === 'gap'
    ? 'ms'
    : task === 'am-detection'
      ? '%'
      : task === 'loudness-match'
        ? 'dB'
        : task === 'detection' || task === 'masking-time'
          ? 'dB'
          : 'Hz';

const floor: Partial<Record<Task, number>> = { gap: 0.5, 'frequency-jnd': 0.25, 'am-detection': 1 };
export function nextLevel(options: Setup, rows: Row[]) {
  if (options.task === 'psychometric') return [2, 16, 4, 32, 8][rows.length % 5];
  if (!floor[options.task] || !rows.length) return options.difficulty;
  const last = rows[rows.length - 1];
  let streak = 0;
  for (let i = rows.length - 1; i >= 0 && rows[i].correct; i--) streak++;
  const scale = !last.correct ? 1.5 : streak % 2 === 0 ? 1 / 1.5 : 1;
  return Number(clamp(last.value * scale, floor[options.task], options.difficulty * 2).toFixed(3));
}
export function stimulus(options: Setup, v: number, seed: number) {
  const { task, choices, hz, offset, reference } = options;
  const rng = random(seed);
  const target =
    task === 'loudness-match' ? 0 : choices === 1 ? +(rng() > 0.5) : 1 + Math.floor(rng() * choices);
  const n = task === 'loudness-match' ? 2 : choices;
  const duration = 0.64,
    gap = 0.26,
    step = duration + gap;
  const out = new Float32Array(Math.round(fs * ((n - 1) * step + duration)));
  for (let j = 1; j <= n; j++) {
    const present = target === j;
    const noise = level(signal(fs * duration, () => rng() - 0.5));
    let segment = signal(fs * duration, (i) => {
      const t = i / fs;
      switch (task) {
        case 'gap':
          return (
            noise[i] * (present ? 1 - gate(t - 0.32 + v / 2000, v / 1000, Math.min(0.001, v / 4000)) : 1)
          );
        case 'am-detection':
          return sine(hz, t) * (present ? 1 + (v / 100) * sine(12, t) : 1);
        case 'detection':
          return noise[i] + (present ? Math.SQRT2 * gain(v) * sine(hz, t) * gate(t - 0.17, 0.3) : 0);
        case 'masking-time':
          return (
            noise[i] * gate(t, 0.32) +
            (present ? Math.SQRT2 * gain(v) * sine(hz, t) * gate(t - 0.32 - offset / 1000, 0.1) : 0)
          );
        case 'loudness-match':
          return sine(j === 1 ? reference : hz, t) * (j === 1 ? 1 : gain(v));
        default:
          return sine(hz + (present ? v : 0), t);
      }
    });
    segment = segment.map((x, i) => x * gate(i / fs, duration, 0.015));
    if (task === 'am-detection' || task === 'frequency-jnd' || task === 'psychometric')
      segment = level(segment);
    out.set(segment, Math.round(fs * step * (j - 1)));
  }
  return { out, target, step };
}

export function signalDetection(rows: Row[]) {
  let hit = 0,
    falseAlarm = 0,
    yes = 0;
  for (const row of rows) {
    if (row.target) {
      yes++;
      hit += row.response;
    } else falseAlarm += row.response;
  }
  const no = rows.length - yes;
  const a = quantile((hit + 0.5) / (yes + 1)),
    b = quantile((falseAlarm + 0.5) / (no + 1));
  return { hit, falseAlarm, yes, no, dprime: a - b, criterion: -(a + b) / 2 };
}

export function fit(rows: Row[], choices: number) {
  const x = [2, 4, 8, 16, 32],
    chance = 1 / choices;
  const points = x.map((v) => rows.filter((r) => r.value === v));
  const rates = points.map((rs) => (rs.length ? mean(rs.map((r) => r.correct!)) : 0));
  let best = Infinity,
    threshold = 1,
    beta = 1;
  const predicted = (v: number, t: number, k: number) => chance + (1 - chance) / (1 + (t / v) ** k);
  for (let t = 0.5; t <= 64; t *= 1.033)
    for (let k = 0.5; k <= 6; k += 0.25) {
      let loss = 0;
      points.forEach((r, i) => {
        const p = clamp(predicted(x[i], t, k), 1e-9, 1 - 1e-9);
        loss -= r.length * (rates[i] * Math.log(p) + (1 - rates[i]) * Math.log(1 - p));
      });
      if (loss < best) {
        threshold = t;
        beta = k;
        best = loss;
      }
    }
  return {
    x,
    rates,
    threshold,
    beta,
    predict: (v: number) => predicted(v, threshold, beta),
    enough: points.every((p) => p.length > 0) && rates.some((v) => v < 1) && rates.some((v) => v > 0),
  };
}
export function summary(options: Setup, rows: Row[]) {
  if (!rows.length) return '还没有记录。请在安静环境以较低、舒适的音量试听。';
  if (options.task === 'loudness-match')
    return (
      '已记录 ' + rows.length + ' 次，第二个音相对电平平均 ' + num(mean(rows.map((r) => r.value))) + ' dB。'
    );
  if (options.choices === 1) {
    const { hit, falseAlarm, yes, no, dprime, criterion } = signalDetection(rows);
    return (
      '命中 ' +
      hit +
      '/' +
      yes +
      '，虚警 ' +
      falseAlarm +
      '/' +
      no +
      '。' +
      (yes && no
        ? 'd′ = ' +
          num(dprime) +
          '，判断标准 c = ' +
          num(criterion) +
          '。按命中、虚警分别加 0.5，分母加 1 校正。'
        : '两类试次都有回答后再估计 d′。')
    );
  }
  const count = rows.reduce((a, r) => a + (r.correct || 0), 0);
  let text = '正确 ' + count + '/' + rows.length + '，正确率 ' + num((100 * count) / rows.length, 1) + '%。';
  if (options.task === 'psychometric') {
    const f = fit(rows, options.choices);
    text += f.enough
      ? '固定猜测率的对数频差逻辑拟合，曲线中点约 ' +
        num(f.threshold) +
        ' Hz，斜率参数 ' +
        num(f.beta) +
        '。样本少或结果靠近搜索边界时不稳定。'
      : '各频差均有数据且包含两种作答结果后显示拟合。';
  } else if (floor[options.task]) {
    const turns: number[] = [];
    let last = 0;
    rows.slice(1).forEach((r, i) => {
      const dir = Math.sign(r.value - rows[i].value);
      if (dir && last && dir !== last) turns.push(rows[i].value);
      if (dir) last = dir;
    });
    text +=
      '轨迹已有 ' +
      turns.length +
      ' 次转折。' +
      (turns.length >= 4
        ? '末四次转折的算术均值为 ' + num(mean(turns.slice(-4))) + ' ' + unit(options.task) + '。'
        : '');
  }
  return text;
}
