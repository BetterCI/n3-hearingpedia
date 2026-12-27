import {
  type Spec,
  fs,
  wave,
  gate,
  level,
  random,
  tau,
  signal,
  gauss,
  grid,
  chart,
  outline,
  gain,
  rms,
} from './core.ts';
import { band, bank } from './dsp.ts';

// Additive voiced source with three smooth spectral peaks. Contours interpolate in Hz.
export function pitchAt(path: number[], pos: number) {
  const i = Math.min(path.length - 2, Math.floor(pos * (path.length - 1)));
  return path[i] + (path[i + 1] - path[i]) * (pos * (path.length - 1) - i);
}
export function vowel(path: number[], f1: number, f2: number, seconds: number) {
  let phase = 0;
  const y = wave(seconds, (t) => {
    const f0 = pitchAt(path, t / seconds);
    phase += (tau * f0) / fs;
    let v = 0;
    for (let k = 1; k * f0 < 4200; k++) {
      const f = k * f0;
      const w = 0.03 + gauss((f - f1) / 95) + 0.72 * gauss((f - f2) / 130) + 0.25 * gauss((f - 3100) / 210);
      v += (Math.sin(k * phase) * w) / Math.sqrt(k);
    }
    return v * gate(t, seconds, 0.045);
  });
  return level(y);
}
export const phonetics: Record<string, Spec> = {
  'mandarin-contour': {
    knobs: [
      ['持续时间', 300, 1200, 50, 700, 'ms'],
      ['元音', ['a', 'i', 'u'], 0],
    ],
    run: ([d, v], s) => {
      const a = vowel(s.path, [780, 300, 340][v], [1250, 2350, 850][v], d / 1000);
      return {
        plots: [
          chart('基频轨迹 · 拖动五个控制点', 'ms', 0, d, { 基频: s.path }, [65, 350]),
          chart('元音波形', 'ms', 0, d, { 合成: a }),
        ],
        audio: { 试听声调: [a] },
        note:
          '基频起点 ' +
          s.path[0] +
          ' Hz，终点 ' +
          s.path[4] +
          ' Hz。模型合成单个元音，四声模板只表示轮廓，不包含辅音、变调或发声方式的差别。',
      };
    },
  },
  vowels: {
    knobs: [
      ['F1', 220, 950, 10, 730, 'Hz'],
      ['F2', 800, 3000, 10, 1250, 'Hz'],
      ['基频', 90, 280, 5, 140, 'Hz'],
    ],
    run: ([f1, f2, f0]) => {
      const a = vowel([f0, f0], f1, f2, 1.2);
      return {
        plots: [
          {
            ...chart(
              '元音平面 · F1 向下增大',
              'F2 / Hz',
              3000,
              800,
              { 当前: [f1], 参考: [780, 300, 340] },
              [950, 220],
            ),
            points: true,
            positions: [[f2], [1250, 2350, 850]],
          },
          chart('合成频谱的共振权重', 'Hz', 0, 4000, {
            峰形: grid(
              301,
              (x) =>
                gauss((x * 4000 - f1) / 95) +
                0.72 * gauss((x * 4000 - f2) / 130) +
                0.25 * gauss((x * 4000 - 3100) / 210),
            ),
          }),
        ],
        audio: { 当前元音: [a] },
        note: '三个参考点为 /a/、/i/、/u/ 的示意设置。第三共振峰固定在 3,100 Hz，仅用谐波加权近似声道。',
      };
    },
  },
  vot: {
    knobs: [
      ['起声延迟', 5, 160, 5, 60, 'ms'],
      ['气流噪声相对水平', -34, -6, 1, -14, 'dB'],
      ['元音基频', 100, 260, 5, 150, 'Hz'],
    ],
    run: ([d, n, f], s) => {
      const start = d * 16,
        voiced = vowel([f, f], 780, 1250, 0.45),
        rng = random(s.seed);
      const y = signal(start + voiced.length, (i) =>
        i < start
          ? (rng() - 0.5) * (i < 64 ? 2 : gain(n) * 3) * gate(i / fs, d / 1000, 0.001)
          : voiced[i - start],
      );
      return {
        plots: [chart('爆破、气流与元音起始', 'ms', 0, d + 90, { 波形: y.slice(0, start + 1441) })],
        audio: { 合成音节: [y] },
        note: '爆破始于 0 ms，元音激励从 ' + d + ' ms 开始。短暂的宽带噪声近似爆破和送气。',
      };
    },
  },
  'speech-bands': {
    speech: 1,
    knobs: [
      ['低频 150–600 Hz', ['关闭', '开启'], 1],
      ['中频 600–2,000 Hz', ['关闭', '开启'], 1],
      ['高频 2–6 kHz', ['关闭', '开启'], 0],
    ],
    run: ([l, m, h], s) => {
      const a = band(s.a, 150, 600),
        b = band(s.a, 600, 2000),
        c = band(s.a, 2000, 6000);
      const y = a.map((v, i) => v * l + b[i] * m + c[i] * h);
      return {
        plots: [
          chart('各带的短时 RMS', 's', 0, 3, { 低频: outline(a), 中频: outline(b), 高频: outline(c) }),
          chart('保留频带的叠加', 's', 0, 3, { 输入: outline(s.a), 输出: outline(y) }),
        ],
        audio: { 选择的频带: [y], 参考: [s.a] },
        note:
          l + m + h
            ? '启用 ' + (l + m + h) + ' 带。二阶带通节串联，频带存在重叠，各带相加不保证无失真重构。'
            : '全部关闭，输出为静音。',
      };
    },
  },
  'local-reversal': {
    speech: 1,
    knobs: [['反转窗口', 5, 500, 5, 70, 'ms']],
    run: ([d], s) => {
      const n = d * 16;
      const y = s.a.map((_, i) => s.a[Math.min(s.a.length, Math.floor(i / n) * n + n) - 1 - (i % n)]);
      return {
        plots: [
          chart('前 500 ms 的采样顺序', '输出时间 / ms', 0, 500, {
            输入时间: grid(1001, (x) => Math.floor((500 * x) / d) * d + d - ((500 * x) % d)),
          }),
          chart('短时 RMS', 's', 0, 3, { 原声: outline(s.a), 反转: outline(y) }),
        ],
        audio: { 局部反转: [y], 原声: [s.a] },
        note:
          '共 ' + Math.ceil(y.length / n) + ' 个窗口，最后不足一窗的部分独立反转。直接拼接可能引入边界声。',
      };
    },
  },
  chimera: {
    speech: 2,
    knobs: [
      ['分析带数', 1, 16, 1, 6],
      ['包络低通', 20, 300, 10, 100, 'Hz'],
    ],
    run: ([m, hz], s) => {
      const a = bank(s.a, m, hz),
        b = bank(s.b, m, hz);
      function mix(e: typeof a, c: typeof a) {
        const y = new Float32Array(s.a.length);
        e.forEach(({ env }, j) => {
          const band = c[j],
            floor = Math.max(1e-6, rms(band.audio) * 0.06);
          for (let i = 0; i < y.length; i++) y[i] += (env[i] * band.audio[i]) / Math.max(floor, band.env[i]);
        });
        return level(y, rms(s.a));
      }
      const ab = mix(a, b),
        ba = mix(b, a);
      return {
        plots: [
          chart('第一频带的包络', 's', 0, 3, { 甲: outline(a[0].env), 乙: outline(b[0].env) }),
          chart('混合后短时 RMS', 's', 0, 3, { 甲包络: outline(ab), 乙包络: outline(ba) }),
        ],
        audio: { 甲: [s.a], 乙: [s.b], 甲包络乙载波: [ab], 乙包络甲载波: [ba] },
        note: '用整流低通估计每带包络，原带通波形除以带下限保护的包络得到近似载波。此处理有残余包络，区别于严格的解析信号分解。',
      };
    },
  },
};
