import { random, gaussian, gauss, tau, mean, rms, corr } from '../studio/core.ts';
import { axis, vector, pip, join, type Knob, type Lesson, type Chart } from './common.ts';

const timeline = axis(201, -200, 600); // 250 Hz
const template = (ms: number) =>
  2.1 * gauss((ms - 56) / 15) - 4.7 * gauss((ms - 104) / 22) + 3.2 * gauss((ms - 188) / 35);
const baseline = (y: number[]) => {
  const dc = mean(y.slice(0, 50));
  return y.map((z) => z - dc);
};
const average = (records: number[][]) => timeline.map((_, i) => mean(records.map((r) => r[i])));
const windowAvg = (y: number[], lo: number, hi: number) =>
  mean(y.filter((_, i) => timeline[i] >= lo && timeline[i] <= hi));
const fmt = (v: number) => v.toFixed(2);
const noise: Knob = ['噪声标准差', 0, 18, 1, 7, 'µV'];
const n: Knob = ['叠加次数', 4, 128, 4, 40, '次'];
const jitter: Knob = ['潜伏期抖动', 0, 40, 4, 8, 'ms'];
const stimulus = { 刺激示例: pip(1000, 90) };
function graph(title: string, data: Record<string, number[]>): Chart {
  return {
    title,
    x: timeline,
    axis: '时间 / ms',
    lines: Object.entries(data).map(([name, data]) => ({ name, data })),
  };
}
export function epochs(n: number, sd: number, delay: number, seed: number, percent = 0) {
  const noise = gaussian(seed),
    rand = random(seed + 173);
  return vector(n, () => {
    const blink = rand() * 100 < percent,
      when = 80 + rand() * 230;
    const dt = noise() * delay,
      offset = noise() * 6;
    const raw = timeline.map(
      (ms) => template(ms - dt) + sd * noise() + offset + (blink ? 86 * gauss((ms - when) / 36) : 0),
    );
    const y = baseline(raw);
    return { blink, raw, y, spread: Math.max(...y) - Math.min(...y) };
  });
}
const odds = join(
  [0, 0, 0, 1, 0].map((k) => pip(k ? 1250 : 1000, 70)),
  230,
);
export function difference(isP3: boolean, amp: number, count: number, sd: number, control: number, seed: number) {
  // Independent epochs. The same physical deviant has its own sensory term.
  const standard = average(epochs(4 * count, sd, 6, seed).map((r) => r.y));
  const rare = average(epochs(count, sd, 6, seed + 382).map((r) => r.y));
  const ref = average(epochs(count, sd, 6, seed + 681).map((r) => r.y));
  const sensory = timeline.map((t) => -1.9 * gauss((t - 126) / 25));
  const effect = timeline.map((t) => (isP3 ? amp * gauss((t - 352) / 63) : -amp * gauss((t - 188) / 36)));
  // Use the same prestimulus baseline for the full simulated epochs and the
  // displayed ground truth, including the tails of the injected components.
  const dev = baseline(rare.map((x, i) => x + sensory[i] + effect[i]));
  const comparison = control ? baseline(ref.map((x, i) => x + sensory[i])) : standard;
  const delta = dev.map((x, i) => x - comparison[i]);
  return { dev, comparison, delta, effect: baseline(effect) };
}
function oddball(isP3: boolean): Lesson {
  const name = isP3 ? 'P300' : 'MMN';
  const range = isP3 ? [280, 440] : [136, 236];
  return {
    id: isP3 ? 'p300' : 'mmn',
    reading: isP3 ? undefined : ['MMN 的传统相减与同刺激对照', 'https://pubmed.ncbi.nlm.nih.gov/20630487/'],
    title: isP3 ? 'P300 目标效应' : 'MMN 差异波',
    question: isP3 ? '目标反应增强后，晚期正波怎样变化？' : '偏差减标准，差异完全来自规律偏离吗？',
    ref: ['听觉诱发电位', 'auditory-evoked-potential'],
    knobs: [
      [name + ' 注入幅度', 0, 10, 1, isP3 ? 6 : 4, 'µV'],
      ['稀有试次', 4, 80, 4, 24, '次'],
      noise,
      ['相减参照', 0, 1, 1, 0, '', ['频繁标准', '同声学对照']],
    ],
    presets: [
      ['零效应', [0, 40, 2, 0]],
      ['同声学对照', [0, 40, 2, 1]],
      ['加入效应', [isP3 ? 6 : 4, 40, 2, 1]],
    ],
    guide:
      '先把注入效应设为零，比较两种相减参照。再恢复效应，观察差异波和已知波形的偏差。声音仅演示稀有刺激的位置。',
    view: ([a, k, s, c], seed) => {
      const { dev, comparison, delta, effect } = difference(isP3, a, k, s, c, seed);
      const signal = windowAvg(delta, range[0], range[1]);
      return {
        charts: [
          graph('相减前 · µV', { 稀有刺激: dev, [c ? '同声学对照' : '频繁标准']: comparison }),
          graph(name + ' 差异波 · µV', { 稀有减参照: delta, 注入效应: effect }),
        ],
        readout: range.join('–') + ' ms 均值 ' + fmt(signal) + ' µV · 稀有 / 参照 ' + k + ' / ' + (c ? k : 4 * k),
        sounds: { 示例音序: odds },
        note: '模拟条件叠加感官项、噪声与假设效应，减去刺激前 200 ms 的均值。同声学对照共享感官项。即使噪声为零，独立的潜伏期抖动（标准差 6 ms）也会留下差异。峰位与分析窗仅为教学设置，真实数据还需考虑适应、任务与参照选择。',
      };
    },
  };
}
// A centered Hann window and a single Fourier bin per displayed frequency.
export function powerMap(freq: number, locked: boolean, count: number, seed: number) {
  const rand = random(seed),
    noise = gaussian(seed + 77);
  const t = axis(301, -400, 800);
  const rows = vector(count, () => {
    const phase = locked ? 0 : rand() * tau;
    return t.map((ms) => noise() * 1.5 + 4 * gauss((ms - 232) / 90) * Math.sin((tau * freq * ms) / 1000 + phase));
  });
  const centres = axis(41, -200, 600),
    bins = axis(13, 4, 28);
  const avg = t.map((_, i) => mean(rows.map((r) => r[i])));
  const total: number[][] = [],
    evoked: number[][] = [];
  for (const f of bins) {
    const weights = vector(101, (i) => 0.5 - 0.5 * Math.cos((tau * i) / 100)),
      norm = 2 / weights.reduce((a, b) => a + b);
    const cos = weights.map((w, i) => w * Math.cos((tau * f * i) / 250));
    const sin = weights.map((w, i) => w * Math.sin((tau * f * i) / 250));
    function power(y: number[], start: number) {
      let re = 0,
        im = 0;
      for (let i = 0; i < 101; i++) {
        re += cos[i] * y[i + start];
        im += sin[i] * y[i + start];
      }
      return ((re * re + im * im) * norm * norm) / 2;
    }
    total.push(centres.map((_, i) => mean(rows.map((r) => power(r, i * 5)))));
    evoked.push(centres.map((_, i) => power(avg, i * 5)));
  }
  return { centres, bins, total, evoked };
}
export function tracking(lag: number, sd: number, seconds: number, seed: number) {
  const r = random(seed),
    e = gaussian(seed + 71);
  const notes = vector(15, () => [1 + 9 * r(), r() * tau]);
  const source = (t: number) => mean(notes.map(([f, p]) => Math.cos(tau * f * t + p))) * 5;
  const input = vector(100 * seconds, (i) => source(i / 100));
  const eeg = input.map((_, i) => source((i - lag / 10) / 100) + sd * e());
  const lags = axis(41, -100, 300);
  const curve = lags.map((x) => corr(input.slice(30, -30), eeg.slice(30 + x / 10, eeg.length - 30 + x / 10)));
  return { input, eeg, lags, curve, best: lags[curve.indexOf(Math.max(...curve))] };
}
export const lessons: Lesson[] = [
  {
    id: 'erp',
    title: 'ERP 叠加',
    question: '多叠加几次，潜伏期抖动也会消失吗？',
    ref: ['听觉诱发电位', 'auditory-evoked-potential'],
    knobs: [n, noise, jitter, ['基线校正', 0, 1, 1, 1, '', ['关闭', '开启']]],
    presets: [
      ['少量试次', [4, 9, 0, 1]],
      ['增加叠加', [100, 9, 0, 1]],
      ['潜伏期抖动', [100, 9, 32, 1]],
    ],
    guide: '同一随机种子下，较大样本包含先前试次。观察刺激前波动，再比较叠加结果与固定模板的差异。',
    view: ([n, s, j, c], seed) => {
      const rows = epochs(n, s, j, seed).map((r) => (c ? r.y : r.raw)),
        avg = average(rows);
      const model = timeline.map(template);
      return {
        charts: [
          graph('事件相关电位 · µV', { 平均: avg, 固定模板: model }),
          graph('单试次与平均 · µV', { 第一试次: rows[0], 平均: avg }),
        ],
        readout: '模板均方根误差 ' + fmt(rms(avg.map((x, i) => x - model[i]))) + ' µV · 叠加 ' + n + ' 次',
        sounds: stimulus,
        note: '单通道合成信号，采样 250 Hz，正向朝上，0 ms 为起音。校正时减去 −200 至 0 ms 之前的均值。假设模板、噪声、偏置和潜伏期抖动彼此独立。',
      };
    },
  },
  {
    id: 'artifacts',
    title: '伪迹剔除',
    question: '把阈值收得更严，会损失多少干净试次？',
    ref: ['脑电图', 'electroencephalography'],
    knobs: [
      ['峰峰值上限', 10, 160, 5, 70, 'µV'],
      ['注入概率', 0, 100, 10, 30, '%'],
      noise,
      ['检查试次', 1, 40, 1, 1, '号'],
    ],
    presets: [
      ['较宽松', [140, 30, 7, 1]],
      ['中间值', [70, 30, 7, 1]],
      ['过严', [10, 30, 7, 1]],
    ],
    guide: '每次重算相同的 40 个模拟试次。改变峰峰值上限，检查注入眨眼的真值、误剔除数量和保留下来的伪迹。',
    view: ([limit, p, s, i], seed) => {
      const rows = epochs(40, s, 6, seed, p),
        keep = rows.filter((r) => r.spread <= limit),
        row = rows[i - 1];
      const compare: Record<string, number[]> = { 全部试次: average(rows.map((r) => r.y)) };
      if (keep.length) compare['保留试次'] = average(keep.map((r) => r.y));
      return {
        charts: [graph('剔除前后 · µV', compare), graph('第 ' + i + ' 试次 · µV', { 当前: row.y })],
        sounds: {},
        readout:
          '保留 ' +
          keep.length +
          ' / 40 · 误剔 ' +
          rows.filter((r) => r.spread > limit && !r.blink).length +
          ' · 漏过 ' +
          keep.filter((r) => r.blink).length,
        note:
          (keep.length ? '' : '没有可用试次，图中只显示原始平均。') +
          '第 ' +
          i +
          ' 次峰峰值 ' +
          fmt(row.spread) +
          ' µV，' +
          (row.blink ? '有' : '无') +
          '注入伪迹。阈值仅用于合成数据练习。',
        extra: [
          ['试次', '注入伪迹', '峰峰值 µV', '处理'],
          ...rows.map((r, j) => [
            j + 1,
            r.blink ? '有' : '无',
            fmt(r.spread),
            r.spread <= limit ? '保留' : '剔除',
          ]),
        ],
      };
    },
  },
  oddball(false),
  oddball(true),
  {
    id: 'time-frequency',
    reading: ['事件相关脑电时频分析与相位锁定', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2632478/'],
    title: '时频分析',
    question: '平均波形中消失的振荡，能在功率图中找回来吗？',
    ref: ['功率谱估计', 'power-spectral-estimation'],
    knobs: [
      ['振荡频率', 6, 26, 2, 10, 'Hz'],
      ['跨试次相位', 0, 1, 1, 0, '', ['随机', '一致']],
      ['试次数', 4, 48, 4, 24, '次'],
    ],
    presets: [
      ['随机相位', [10, 0, 24]],
      ['固定相位', [10, 1, 24]],
      ['高频振荡', [22, 0, 24]],
    ],
    guide: '图 1 先求功率再平均，图 2 先叠加波形再求功率。两图使用相同色阶，请对照同一时刻与频率。',
    view: ([f, c, n], seed) => {
      const { centres, bins, total, evoked } = powerMap(f, !!c, n, seed);
      const map = (title: string, a: number[][]): Chart => ({
        title,
        axis: '时间 / ms',
        x: centres,
        lines: bins.map((v, i) => ({ name: String(v), data: a[i] })),
        heat: true,
        heatMax: 10,
      });
      const value = (a: number[][]) => fmt(a[bins.indexOf(f)][centres.indexOf(240)]);
      return {
        charts: [map('总功率 · 频率 / Hz', total), map('锁相平均波形的功率 · Hz', evoked)],
        sounds: {},
        readout: '240 ms · ' + f + ' Hz · 总功率 ' + value(total) + ' / 平均波功率 ' + value(evoked) + ' µV²',
        note: '400 ms Hann 窗，步长 20 ms。按 2 Hz 间隔计算正弦投影功率，各频点并不独立。总功率含锁相和非锁相成分。色阶按平方根显示，未做基线比值校正。',
      };
    },
  },
  {
    id: 'tracking',
    title: '神经跟踪',
    question: '用时滞相关，能找回注入的脑电延迟吗？',
    ref: ['言语神经跟踪', 'neural-speech-tracking'],
    knobs: [
      ['注入延迟', 0, 250, 10, 110, 'ms'],
      ['噪声标准差', 0, 5, 0.25, 1.5, '相对单位'],
      ['分析长度', 2, 20, 2, 6, 's'],
    ],
    presets: [
      ['无噪声', [110, 0, 6]],
      ['高噪声', [110, 4, 2]],
      ['延长记录', [110, 4, 16]],
    ],
    guide: '先用无噪声条件验证时间方向。增大噪声，再增加记录长度，对照相关峰与注入的时延。',
    view: ([lag, sd, length], seed) => {
      const a = tracking(lag, sd, length, seed);
      return {
        charts: [
          {
            title: '时滞相关 · r',
            axis: '时滞 / ms',
            x: a.lags,
            lines: [{ name: '相关系数', data: a.curve }],
            bounds: [-1, 1],
          },
          {
            title: '前 2 秒 · 相对值',
            axis: '时间 / s',
            x: axis(200, 0, 1.99),
            lines: [
              { name: '模拟特征', data: a.input.slice(0, 200) },
              { name: '模拟脑电', data: a.eeg.slice(0, 200) },
            ],
          },
        ],
        readout: '注入 ' + lag + ' ms · 峰值 ' + a.best + ' ms · r = ' + fmt(Math.max(...a.curve)),
        sounds: {},
        note: '模拟特征由多个低频分量相加，按 100 Hz 采样。正时滞表示脑电在后。特征两端各留 300 ms 用于对齐。相关峰只用来核对这个模型的延迟。',
      };
    },
  },
];
