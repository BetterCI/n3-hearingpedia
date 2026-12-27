import { fs, tau, rms, random, level, wave, sine, gate, gain, db } from '../studio/core.ts';
import { band, envelope } from '../studio/dsp.ts';
import { carfacRms, carneySweep } from './model-samples.ts';
import { axis, vector, type Lesson } from './common.ts';

// Complex demodulation, four identical one-pole lowpasses, real reconstruction.
export function gamma(x: Float32Array, cf: number, width: number) {
  const r = Math.exp((-tau * width) / fs),
    u = new Float64Array(4),
    v = new Float64Array(4);
  return x.map((sample, i) => {
    const a = (tau * cf * i) / fs,
      c = Math.cos(a),
      s = Math.sin(a);
    let re = c * sample,
      im = -s * sample;
    for (let j = 0; j < 4; j++) {
      re = u[j] = r * u[j] + (1 - r) * re;
      im = v[j] = r * v[j] + (1 - r) * im;
    }
    return 2 * (re * c - im * s);
  });
}
function front(cf: number, width: number, x: Float32Array) {
  const bw = width * 24.7 * (1 + 0.00437 * cf);
  const high = Math.sqrt(cf * cf + (bw / 2) ** 2) + bw / 2;
  return [gamma(x, cf, bw * 1.019), band(x, high - bw, high)];
}

const fmt = (x: number) => x.toFixed(2);
const sample = (x: Float32Array, n = 250) => vector(n, (i) => x[Math.floor((x.length * i) / n)]);
function mod(f: number, m: number, depth: number) {
  return wave(0.5, (t) => sine(f, t) * (1 + (depth / 100) * sine(m, t)) * gate(t, 0.5, 0.01));
}
export const lessons: Lesson[] = [
  {
    id: 'filters',
    reading: ['由陷波噪声数据估计听觉滤波器形状', 'https://pubmed.ncbi.nlm.nih.gov/2228789/'],
    title: '滤波器组',
    question: '同一段带噪纯音，两种前端在哪些频带有响应？',
    ref: ['听觉滤波器', 'auditory-filter'],
    knobs: [
      ['输入频率', 400, 2400, 50, 1000, 'Hz'],
      ['取样通道', 400, 2400, 50, 1000, 'Hz'],
      ['带宽倍数', 0.5, 2, 0.25, 1, '×'],
      ['输入信噪比', -12, 24, 3, 3, 'dB'],
    ],
    presets: [
      ['对准中心', [1000, 1000, 1, 3]],
      ['偏离中心', [1250, 1000, 1, 3]],
      ['宽带噪声', [1000, 1000, 2, -9]],
    ],
    guide: '先保存一组条件。保持频率和噪声序列不变，扩大带宽，再观察通道输出和信噪比。',
    view: ([f, cf, w, snr], seed) => {
      const rand = random(seed);
      const tone = level(wave(0.25, (t) => sine(f, t) * gate(t, 0.25)));
      const noise = level(
        wave(0.25, (t) => (rand() - 0.5) * gate(t, 0.25)),
        gain(-snr),
      );
      const both = tone.map((a, i) => a + noise[i]),
        freq = axis(41, 400, 2400);
      const bands = freq.map((v) => front(v, w, both).map((x) => db(rms(x))));
      const out = front(cf, w, both),
        clean = front(cf, w, tone),
        n = front(cf, w, noise);
      const ratios = clean.map((x, i) => db(rms(x) / rms(n[i])));
      const names = ['四级复滤波', '双节带通'];
      return {
        charts: [
          {
            title: '通道 RMS · dB re 1',
            axis: '中心频率 / Hz',
            x: freq,
            lines: names.map((name, i) => ({ name, data: bands.map((b) => b[i]) })),
          },
          {
            title: '所选通道 · 稳态片段',
            axis: '时间 / ms',
            x: axis(240, 100, 100 + 239000 / fs),
            lines: names.map((name, i) => ({ name, data: out[i].slice(1600, 1840) })),
          },
        ],
        readout: cf + ' Hz 通道 · 输出信噪比 ' + fmt(ratios[0]) + ' / ' + fmt(ratios[1]) + ' dB',
        sounds: { 输入: both, 四级复滤波: out[0], 双节带通: out[1] },
        note: '用四级复数低通近似 Gammatone，另一路串联两节带通。两者使用相同的名义带宽参数，实际带宽可不同。分开滤波纯音与噪声后计算输出信噪比。试听分别归一，数值按归一前计算。',
      };
    },
  },
  {
    id: 'envelope',
    title: '包络与平滑',
    question: '平滑窗口改变后，还能跟住快速起伏吗？',
    ref: ['时域包络', 'temporal-envelope'],
    knobs: [
      ['调制频率', 5, 150, 5, 40, 'Hz'],
      ['低通参数', 10, 300, 10, 60, 'Hz'],
      ['调制深度', 0, 100, 10, 80, '%'],
    ],
    presets: [
      ['慢调制', [10, 60, 80]],
      ['快调制', [120, 60, 80]],
      ['扩大通带', [120, 240, 80]],
    ],
    guide: '切换调制速率，保持低通参数不变。再让低通参数增大，比较包络对原始起伏的跟踪。',
    view: ([m, cut, d]) => {
      const input = mod(1200, m, d),
        env = envelope(input, cut).map((v) => (v * Math.PI) / 2);
      const t = axis(500, 0, 499);
      const ref = t.map((u) => gate(u / 1000, 0.5, 0.01) * (1 + (d / 100) * sine(m, u / 1000)));
      const steady = env.slice(1600, 6400);
      const high = Math.max(...steady),
        low = Math.min(...steady);
      return {
        charts: [
          {
            title: '调制包络 · 线性幅度',
            axis: '时间 / ms',
            x: t,
            lines: [
              { name: '输入包络', data: ref },
              { name: '整流与平滑', data: sample(env, 500) },
            ],
          },
        ],
        sounds: { 调幅音: input, 包络重调制: env.map((v, i) => v * sine(1200, i / fs)) },
        readout: '稳态峰谷深度 ' + ((100 * (high - low)) / (high + low)).toFixed(1) + '% · 载频 1,200 Hz',
        note: '取绝对值后做两次一阶低通，再乘 π/2 近似补偿纯音整流的尺度。峰谷在 100–400 ms 内计算，含残余纹波。',
      };
    },
  },
  {
    id: 'carfac',
    title: 'CARFAC 压缩',
    question: '输入每增加 15 dB，模拟基底膜输出增加多少？',
    ref: ['CARFAC 耳蜗模型', 'carfac-cochlear-model'],
    knobs: [
      ['区间起点', -80, -35, 15, -65, 'dB'],
      ['对照斜率', 0.3, 1, 0.1, 1, 'dB/dB'],
    ],
    presets: [
      ['低输入', [-80, 1]],
      ['高输入', [-35, 1]],
      ['压缩对照', [-50, 0.6]],
    ],
    guide: '五个点取自站内 CARFAC 复现实验。选择相邻两点，调整参照直线的斜率，比较局部增长和手动设置的参照线。',
    view: ([lo, slope]) => {
      const x = axis(5, -80, -20),
        i = x.indexOf(lo),
        y = carfacRms.map(db);
      const line = x.map((v) => y[i] + (v - lo) * slope);
      const slopes = y.slice(1).map((v, j) => (v - y[j]) / 15);
      return {
        charts: [
          {
            title: '基底膜输出 · dB re 1',
            axis: '输入峰值级 / dB re 1',
            x,
            lines: [
              { name: 'CARFAC 预计算', data: y },
              { name: '参照直线', data: line },
            ],
            points: true,
          },
          {
            title: '局部增长 · dB/dB',
            axis: '区间起点 / dB re 1',
            x: x.slice(0, -1),
            lines: [{ name: '局部斜率', data: slopes }],
            bounds: [0, 1],
          },
        ],
        readout:
          lo + ' 至 ' + (lo + 15) + ' dB · 输出增加 ' + fmt(15 * slopes[i]) + ' dB · 斜率 ' + fmt(slopes[i]),
        sounds: {},
        note: '使用本站 NumPy CARFAC 双电容配置的五次预计算。1 kHz 纯音，极点 992.9 Hz，取 70–110 ms 的 RMS。参照线锚定在所选区间起点，网页只重算斜率和差值。数值单位为数字相对级。',
        extra: [
          ['输入 dB', '输出 RMS', '输出 dB', '与参照差 dB'],
          ...x.map((v, j) => [v, carfacRms[j].toFixed(5), fmt(y[j]), fmt(y[j] - line[j])]),
        ],
      };
    },
  },
  {
    id: 'carney',
    title: '脑干调制',
    question: '输入均值相同，调制频率还能改变模型输出吗？',
    ref: ['Carney 脑干调制处理模型', 'carney-brainstem-modulation-model'],
    knobs: [
      ['最佳调制频率', 0, 2, 1, 1, '', ['50 Hz', '100 Hz', '200 Hz']],
      ['输出分支', 0, 1, 1, 0, '', ['增强型 BE', '抑制型 BS']],
      ['探查位置', 0, 18, 1, 9, '号'],
    ],
    presets: [
      ['低频增强', [0, 0, 5]],
      ['高频增强', [2, 0, 14]],
      ['抑制分支', [1, 1, 9]],
    ],
    guide: '将增强型与抑制型分支分别保存为 A、B。观察去掉下丘半波整流以后，同一组频率上的曲线如何改变。',
    view: ([index, j, k]) => {
      const rows = carneySweep.filter((r) => r[0] === [50, 100, 200][index]);
      const freq = rows.map((r) => r[1]),
        out = rows.map((r) => r[4 + j]),
        raw = rows.map((r) => r[6 + j]);
      return {
        charts: [
          {
            title: '模型输出 · 平均响应',
            x: freq,
            axis: '调制频率 / Hz',
            points: true,
            lines: [
              { name: j ? 'BS' : 'BE', data: out },
              { name: '去掉下丘整流', data: raw },
            ],
          },
          {
            title: '模型输入与耳蜗核输出',
            x: freq,
            axis: '调制频率 / Hz',
            lines: [
              { name: '模拟输入', data: rows.map((r) => r[2]) },
              { name: '耳蜗核', data: rows.map((r) => r[3]) },
            ],
          },
        ],
        readout: '第 ' + k + ' 号 · ' + freq[k] + ' Hz · ' + fmt(out[k]) + ' / ' + fmt(raw[k]),
        sounds: {},
        note: '使用站内 AMT 1.6.0 的 carney2015 扫频记录。调制输入均值为 150、深度为 80%，0 Hz 表示未调制。按钮切换已计算的分支，数值不能解释为行为阈值。',
        extra: [
          ['编号', '调制频率 Hz', '增强型 BE', '抑制型 BS'],
          ...rows.map((r, i) => [i, r[1], fmt(r[4]), fmt(r[5])]),
        ],
      };
    },
  },
];
