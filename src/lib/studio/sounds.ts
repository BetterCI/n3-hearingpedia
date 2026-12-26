import {
  type Spec,
  fs,
  wave,
  gate,
  level,
  random,
  sine,
  tau,
  signal,
  gauss,
  grid,
  chart,
  outline,
  range,
  num,
  gain,
  rms,
} from './core.ts';
import { harmonicWeight } from './listening-presets.ts';

function shepard(t: number, base: number, c: number, width: number) {
  let sum = 0;
  for (let k = -3; k <= 5; k++) {
    const f = base * 2 ** k;
    if (f >= 35 && f < 7200) sum += sine(f, t) * gauss(Math.log2(f / c) / width);
  }
  return sum;
}
export const sounds: Record<string, Spec> = {
  continuity: {
    knobs: [
      ['中断长度', 40, 500, 10, 180, 'ms'],
      ['纯音频率', 250, 1200, 50, 500, 'Hz'],
      ['填充噪声相对水平', -10, 15, 1, 5, 'dB'],
    ],
    run: ([gap, f, d], s) => {
      const rng = random(s.seed),
        scale = gain(d) * Math.sqrt(1.5);
      const clean = wave(2, (t) => sine(f, t) * gate(t, 2));
      const mid = (t: number) => gate(t - 1 + gap / 2000, gap / 1000, 0.005);
      const cut = clean.map((v, i) => v * (1 - mid(i / fs)));
      const fill = signal(clean.length, (i) => scale * (rng() * 2 - 1) * mid(i / fs));
      const mix = cut.map((v, i) => v + fill[i]);
      return {
        plots: [chart('短时 RMS', 's', 0, 2, { 静默: outline(cut), 填补: outline(mix) })],
        audio: { 静默中断: [cut], 噪声填补: [mix], 连续加噪: [clean.map((v, i) => v + fill[i])] },
        note: '后两个版本使用完全相同的填充噪声。只有最后一个版本在噪声中保留了纯音。',
      };
    },
  },
  bmld: {
    knobs: [
      ['纯音频率', 250, 1000, 50, 500, 'Hz'],
      ['信噪比', -35, -5, 1, -21, 'dB'],
    ],
    run: ([f, d], s) => {
      const rng = random(s.seed),
        noise = level(wave(2, () => rng() - 0.5)),
        tone = wave(2, (t) => Math.SQRT2 * gain(d) * sine(f, t));
      const a = noise.map((v, i) => (v + tone[i]) * gate(i / fs, 2)),
        b = noise.map((v, i) => (v - tone[i]) * gate(i / fs, 2));
      return {
        plots: [
          chart('反相条件的双耳输入 · 前 20 ms 稳态片段', 'ms', 0, 20, {
            左耳: a.slice(400, 721),
            右耳: b.slice(400, 721),
          }),
          chart('左右相减', 'ms', 0, 20, { 同相: [0, 0], 反相: range(321, (i) => a[i + 400] - b[i + 400]) }),
        ],
        audio: { 'N₀S₀': [a, a], 'N₀Sπ': [a, b], 仅噪声: [noise, noise] },
        note: '两个耳道共享同一段噪声，第二种条件将右耳纯音乘以 −1。相减只是展示信号差异，不能代替实际双耳听觉模型。',
      };
    },
  },
  shepard: {
    knobs: [
      ['谱包络中心', 300, 1500, 50, 650, 'Hz'],
      ['宽度 σ', 0.4, 1.4, 0.1, 1, '倍频程'],
      ['方向', ['上行', '下行'], 0],
    ],
    run: ([c, w, dir]) => {
      const hz = (k: number) => 160 * 2 ** (((dir ? 12 - (k % 12) : k) % 12) / 12);
      const y = wave(6, (t) => {
        const k = Math.floor(t * 4),
          u = t - k * 0.25;
        return shepard(u, hz(k), c, w) * gate(u, 0.24, 0.03);
      });
      const lines = range(361, () => 0);
      for (let j = -3; j <= 5; j++)
        if (hz(0) * 2 ** j >= 35 && hz(0) * 2 ** j < 7200)
          lines[Math.round((Math.log2(hz(0) / c) + j + 6) * 30)] = gauss((Math.log2(hz(0) / c) + j) / w);
      return {
        plots: [
          chart('起始音各八度的权重', '相对中心 / 倍频程', -6, 6, {
            谱包络: grid(361, (x) => gauss((12 * x - 6) / w)),
            分量: lines,
          }),
          chart('循环中的参考频率 / Hz', '步', 1, 24, { 频率: range(24, hz) }),
        ],
        audio: { 试听循环: [y] },
        note: '每组 12 步，重复两组。相邻分量相隔一个八度，参考频率回绕时，其他八度的分量仍可衔接。',
      };
    },
  },
  beats: {
    knobs: [
      ['中心频率', 300, 1100, 1, 440, 'Hz'],
      ['两音频差', 0, 160, 1, 4, 'Hz'],
    ],
    run: ([f, d]) => {
      const tone = (sign: number) => wave(3, (t) => sine(f + (sign * d) / 2, t) * gate(t, 3));
      const a = tone(-1),
        b = tone(1);
      return {
        plots: [
          chart(
            '理论包络 · 峰值归一化',
            's',
            0,
            1,
            { 包络: grid(1601, (x) => Math.abs(Math.cos(Math.PI * d * x))) },
            [0, 1],
          ),
          chart('双音相加', 'ms', 100, 115, { 波形: range(241, (i) => a[1600 + i] + b[1600 + i]) }),
        ],
        audio: { 双音: [a.map((v, i) => v + b[i])], 单音: [a] },
        note:
          '两频率为 ' +
          (f - d / 2) +
          ' Hz 和 ' +
          (f + d / 2) +
          ' Hz。' +
          (d ? '包络每秒起伏 ' + d + ' 次，相邻峰值相隔 ' + num(1000 / d, 1) + ' ms。' : '两音完全同频，包络没有起伏。'),
      };
    },
  },
  timbre: {
    knobs: [
      ['基频', 100, 320, 10, 180, 'Hz'],
      ['谱斜率', 0, 18, 1, 6, 'dB/倍频程'],
      ['相位弯曲', 0, 1, 0.1, 0.4],
      ['起音', 5, 600, 5, 30, 'ms'],
      ['谐波总数（含基频）', 1, 12, 1, 12],
    ],
    run: ([f, s, p, r, count = 12]) => {
      const amps = range(12, (k) => k < count ? harmonicWeight(k + 1, s) : 0);
      const norm = Math.hypot(...amps);
      const y = wave(1.8, (t) => {
        let v = 0;
        for (let k = 0; k < count; k++)
          v += amps[k] * Math.sin(tau * (k + 1) * f * t + (p * Math.PI * k * (k + 1)) / 12);
        // Independent attack and release. Keep steady-state RMS fixed across spectra.
        const envelope = t < 0.9 ? gate(t, 1.8, r / 1000) : gate(t, 1.8, 0.06);
        return v * envelope / norm;
      });
      return {
        plots: [
          chart('谐波相对幅度', '谐波序号', 1, 12, { 幅度: amps }, [0, 1]),
          chart('稳态波形', 'ms', 0, 20, { 合成: y.slice(fs, fs + 321) }),
          chart('幅度轮廓', 's', 0, 1.8, { 短时RMS: outline(y) }),
        ],
        audio: { 合成音: [y] },
        playbackGain: 0.05,
        note: (count === 1
          ? '只有 ' + f + ' Hz 一个分量。增加谐波总数后，再试试谱斜率和相位。'
          : '从 ' + f + ' 到 ' + f * count + ' Hz 共 ' + count + ' 个分量，相邻谱线间隔 ' + f + ' Hz。') +
          '起音用时 ' + r + ' ms。各组稳态均方根幅度相同，听感响度仍可能不同。',
      };
    },
  },
  room: {
    speech: 1,
    knobs: [
      ['房间边长', 3, 22, 0.5, 7, 'm'],
      ['尾声衰减 60 dB 用时', 0.1, 2, 0.1, 0.8, 's'],
      ['早期反射强度', 0, 0.9, 0.05, 0.5],
    ],
    run: ([side, t60, g], s) => {
      const delay = Math.round((fs * side) / 343);
      const y = signal(s.a.length + fs * t60, (i) => (s.a[i] || 0) + g * (s.a[i - delay] || 0));
      for (const ratio of [1.12, 1.41, 1.76, 2.1, 2.67, 3.11]) {
        const len = Math.round(delay * ratio),
          decay = 10 ** ((-3 * len) / (fs * t60));
        const buf = new Float32Array(len);
        y.forEach((_, i) => {
          const v = buf[i % len];
          buf[i % len] = (s.a[i] || 0) + decay * v;
          y[i] += v * decay * 0.18;
        });
      }
      return {
        plots: [
          chart('直达与混响的短时 RMS', 's', 0, y.length / fs, {
            输入: outline(signal(y.length, (i) => s.a[i] || 0)),
            输出: outline(y),
          }),
        ],
        audio: { 干声: [s.a], 房间模拟: [y] },
        note:
          '首个反射比直达声晚 ' +
          num((delay / fs) * 1000, 1) +
          ' ms。用一条早反射和六条反馈延迟模拟尾声，未计算真实房间的几何声场。',
      };
    },
  },
  phantom: {
    speech: 1,
    knobs: [
      ['短片段 A 起点', 0, 2400, 10, 840, 'ms'],
      ['短片段 B 起点', 0, 2400, 10, 1810, 'ms'],
      ['片段时长', 120, 480, 10, 250, 'ms'],
    ],
    run: ([a, b, len], s) => {
      const n = 16 * len;
      const ear = (swap: number) =>
        signal(
          n * 16,
          (i) => s.a[16 * ((Math.floor(i / n) + swap) % 2 ? b : a) + (i % n)] * gate((i % n) / fs, n / fs),
        );
      const l = ear(0),
        r = ear(1);
      return {
        plots: [
          chart('两耳短片段的 RMS', 'ms', 0, 4 * len, {
            左: outline(l.slice(0, n * 4)),
            右: outline(r.slice(0, n * 4)),
          }),
        ],
        audio: { 双耳交错: [l, r], 仅听左侧: [l] },
        note: '使用同一语音中不同位置的片段。A、B 每 ' + len + ' ms 交换一次，共 16 个位置。',
      };
    },
  },
  tritone: {
    knobs: [
      ['第一音起始位置', 0, 11, 1, 2, '半音'],
      ['包络中心', 300, 1400, 25, 700, 'Hz'],
    ],
    run: ([k, c]) => {
      const f = 150 * 2 ** (k / 12),
        a = wave(1.6, (t) => shepard(t, t < 0.8 ? f : f * Math.SQRT2, c, 1) * gate(t % 0.8, 0.65, 0.06));
      const weight = (base: number) =>
        grid(501, (x) => {
          const v = 8 * x - 4;
          return gauss(v) * gauss(Math.sin(Math.PI * (v - Math.log2(base / c))) / 0.065);
        });
      return {
        plots: [
          chart('复合音谱线 · 窄峰示意', '相对中心 / 倍频程', -4, 4, {
            第一音: weight(f),
            第二音: weight(f * Math.SQRT2),
          }),
        ],
        audio: { 判断高低: [a] },
        note: '第二组各分量相对第一组移动 6 个半音。两组均由八度间隔的分量叠加，判断取决于听者。',
      };
    },
  },
  octave: {
    knobs: [
      ['低音频率', 200, 650, 25, 400, 'Hz'],
      ['交换间隔', 120, 600, 10, 250, 'ms'],
    ],
    run: ([f, d]) => {
      const ear = (p: number) =>
        signal(
          16 * d * 16,
          (i) =>
            sine(f * (1 + ((Math.floor(i / (d * 16)) + p) % 2)), i / fs) *
            gate((i % (16 * d)) / fs, d / 1000),
        );
      const l = ear(0),
        r = ear(1);
      return {
        plots: [
          chart('输入频率 / Hz', 'ms', 0, d * 8, {
            左耳: grid(401, (x) => f * (1 + (Math.floor(7.999 * x) % 2))),
            右耳: grid(401, (x) => f * (2 - (Math.floor(7.999 * x) % 2))),
          }),
        ],
        audio: { 双耳: [l, r], 左侧输入: [l], 右侧输入: [r] },
        note: '两耳轮流播放 ' + f + ' 和 ' + 2 * f + ' Hz，左右始终交换。单侧对照送至双耳。',
      };
    },
  },
  precedence: {
    knobs: [
      ['延迟', 0, 100, 1, 8, 'ms'],
      ['落后侧相对幅度', -24, 0, 1, -4, 'dB'],
      ['领先耳', ['左侧', '右侧'], 0],
    ],
    run: ([d, l, side], s) => {
      const rng = random(s.seed),
        burst = wave(0.012, (t) => (rng() - 0.5) * gate(t, 0.012, 0.001));
      const a = signal(fs * 3, (i) => burst[i % 8000] || 0),
        b = signal(a.length, (i) => gain(l) * (a[i - 16 * d] || 0));
      return {
        plots: [chart('首对短声', 'ms', 0, 120, { 先到: a.slice(0, 1921), 后到: b.slice(0, 1921) })],
        audio: { 试听短声: side ? [b, a] : [a, b] },
        note: '每 500 ms 重复一次。第二耳接收同一噪声段的延迟副本。',
      };
    },
  },
  restoration: {
    speech: 1,
    knobs: [
      ['缺口起点', 0, 2500, 10, 1020, 'ms'],
      ['替换长度', 40, 400, 10, 150, 'ms'],
    ],
    run: ([p, d], s) => {
      const rng = random(s.seed),
        a = s.a,
        mask = (i: number) => gate((i / 16 - p) / 1000, d / 1000, 0.004);
      const cut = a.map((v, i) => v * (1 - mask(i))),
        volume = rms(a) * Math.sqrt(12);
      const noisy = cut.map((v, i) => v + volume * (rng() - 0.5) * mask(i));
      return {
        plots: [
          chart('语音缺口 · 短时 RMS', 's', 0, 3, {
            参考: outline(a),
            静默: outline(cut),
            填补: outline(noisy),
          }),
        ],
        audio: { 静默: [cut], 替换为噪声: [noisy], 完整语音: [a] },
        note: '替换区间 ' + p + '–' + (p + d) + ' ms。按时间切片，不假定切点恰好对应音素边界。',
      };
    },
  },
};
