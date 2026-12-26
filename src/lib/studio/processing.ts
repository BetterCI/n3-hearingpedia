import {
  type Spec,
  fs,
  level,
  gaussian,
  signal,
  chart,
  heat,
  range,
  num,
  db,
  gain,
  rms,
  outline,
  corr,
  clamp,
} from './core.ts';
import { mask, fft, frame, lowpass } from './dsp.ts';

export const processing: Record<string, Spec> = {
  denoise: {
    speech: 1,
    knobs: [
      ['输入信噪比', -10, 20, 1, 4, 'dB'],
      ['噪声功率估计倍率', 0.25, 3, 0.25, 1],
      ['增益下限', 0, 0.5, 0.05, 0.05],
    ],
    run: ([snr, k, floor], s) => {
      const rng = gaussian(s.seed),
        a = s.a,
        noise = level(
          signal(a.length, () => rng()),
          rms(a) * gain(-snr),
        ),
        x = a.map((v, i) => v + noise[i]);
      const pn = rms(noise) ** 2 * 256 * k;
      const subtract = mask(x, undefined, (_, __, p) =>
        Math.max(floor, Math.sqrt(Math.max(0, 1 - pn / (p + 1e-12)))),
      );
      const wiener = mask(x, undefined, (_, __, p) => Math.max(floor, 1 - pn / (p + 1e-12)));
      const metric = (y: Float32Array) => num(db(rms(a) / Math.max(1e-9, rms(a.map((v, i) => v - y[i])))), 1);
      return {
        plots: [
          heat('谱减后时频能量', 's', 3, subtract.image, '0–8 kHz'),
          heat('维纳增益后时频能量', 's', 3, wiener.image, '0–8 kHz'),
        ],
        audio: { 含噪: [x], 谱减: [subtract.y], 维纳: [wiener.y], 干净参考: [a] },
        note:
          '相对参考的波形信噪比为谱减 ' +
          metric(subtract.y) +
          ' dB，维纳 ' +
          metric(wiener.y) +
          ' dB。以白噪声方差估计每个频点噪声功率，后者用非负功率差估计信号功率。',
      };
    },
  },
  paint: {
    speech: 1,
    knobs: [
      ['画笔', ['衰减', '恢复'], 0],
      ['半径', 1, 12, 1, 4, '格'],
      ['涂抹区域增益', -70, 0, 1, -50, 'dB'],
    ],
    run: ([, , d], s) => {
      const g = gain(d);
      const { y, image } = mask(s.a, undefined, (t, f) =>
        s.pixels[Math.min(63, Math.floor(f * 64))][Math.floor(t * 96)] ? g : 1,
      );
      const cells = s.pixels.reduce((a, row) => a + row.reduce((v, k) => v + k, 0), 0);
      return {
        plots: [
          heat('编辑后的语谱图 · 直接涂画', 's', 3, image, '0–8 kHz'),
          chart('编辑前后 RMS', 's', 0, 3, { 参考: outline(s.a), 编辑: outline(y) }),
        ],
        audio: { 编辑结果: [y], 原声: [s.a] },
        note:
          '已选择 ' +
          num((100 * cells) / (64 * 96), 1) +
          '% 的格子。使用 512 点正弦窗、256 点帧移，保留原相位，经逆变换重叠相加。亮度为相对对数能量。',
      };
    },
  },
  separate: {
    speech: 2,
    knobs: [
      ['目标与干扰能量比', -15, 15, 1, 0, 'dB'],
      ['分离方式', ['二值掩膜', '软掩膜'], 1],
    ],
    run: ([d, soft], s) => {
      const a = level(s.a),
        b = level(s.b, gain(-d)),
        mix = a.map((v, i) => v + b[i]);
      const m = mask(mix, a, () => 1);
      // Use a common 512-point STFT to get the source powers in matching bin order.
      const powers: number[] = [];
      mask(b, undefined, (_, __, p) => {
        powers.push(p);
        return 1;
      });
      let k = 0;
      const out = mask(mix, a, (_, __, _p, r) => {
        const interference = powers[k++];
        return soft ? r / (r + interference + 1e-16) : +(r > interference);
      });
      return {
        plots: [
          heat('混合语音', 's', 3, m.image, '0–8 kHz'),
          heat('掩膜保留部分', 's', 3, out.image, '0–8 kHz'),
        ],
        audio: { 混合: [mix], 提取目标: [out.y], 剩余部分: [mix.map((v, i) => v - out.y[i])], 目标参考: [a] },
        note: '二值掩膜保留目标功率占优的频点，软掩膜使用目标占两路功率和的比例。采用干净轨道的已知信息。',
      };
    },
  },
  cepstral: {
    speech: 1,
    knobs: [
      ['帧起点', 0, 2900, 5, 1000, 'ms'],
      ['保留低倒频', 2, 120, 1, 28, '样本'],
    ],
    run: ([t, q], s) => {
      const { mag } = frame(s.a, 16 * t, 1024);
      const log = mag.map((x) => db(x)),
        re = log.slice(),
        im = new Float64Array(1024);
      fft(re, im, true);
      const cep = re.slice(1, 241);
      for (let i = q + 1; i < 1024 - q; i++) {
        re[i] = 0;
        im[i] = 0;
      }
      fft(re, im);
      return {
        plots: [
          chart('对数幅度与平滑谱 / dB', 'Hz', 0, 4000, { 原谱: log.slice(0, 257), 平滑: re.slice(0, 257) }),
          chart('实倒谱 · 省略零阶', '倒频 / ms', 1 / 16, 15, { 倒谱: cep }),
        ],
        note:
          '64 ms Hann 窗，保留对称的 ±' + q + ' 个低阶系数与零阶，截断位置对应 ' + num(q / 16, 3) + ' ms。',
      };
    },
  },
  mfcc: {
    speech: 1,
    knobs: [
      ['帧起点', 0, 2950, 5, 1000, 'ms'],
      ['预加重系数', 0, 1, 0.01, 0.97],
      ['Mel 滤波器数', 16, 40, 2, 26],
      ['输出系数', 6, 16, 1, 13],
    ],
    run: ([t, pre, n, count], s) => {
      const { samples, mag } = frame(s.a, 16 * t, 512, pre);
      const mel = (hz: number) => Math.log1p(hz / 700);
      const edges = range(n + 2, (i) => 700 * Math.expm1((mel(8000) * i) / (n + 1)));
      const logs = range(n, (j) => {
        const [l, m, h] = edges.slice(j, j + 3);
        let sum = 0;
        for (let i = 0; i <= 256; i++) {
          const f = (i * fs) / 512;
          sum += (mag[i] ** 2 / 512) * clamp(Math.min((f - l) / (m - l), (h - f) / (h - m)));
        }
        return Math.log(Math.max(sum, 1e-12));
      });
      const mfcc = range(
        count,
        (k) =>
          Math.sqrt((k ? 2 : 1) / n) *
          logs.reduce((v, x, i) => v + x * Math.cos((Math.PI * k * (i + 0.5)) / n), 0),
      );
      return {
        plots: [
          chart('预加重与 Hann 窗', 'ms', 0, 511 / 16, { 帧: samples }),
          chart('Mel 三角滤组的对数能量', '滤波器', 1, n, { 能量: logs }),
          chart('正交 DCT-II · 含 C0', '序号', 0, count - 1, { 系数: mfcc }),
        ],
        note:
          '采样率 16 kHz，帧长 32 ms。频点功率取幅度平方除以 512，三角权重未做面积归一化。第三图保留从 C0 开始的 ' +
          count +
          ' 个系数。',
      };
    },
  },
  quality: {
    speech: 1,
    knobs: [
      ['延迟', 0, 100, 1, 10, 'ms'],
      ['白噪声相对电平', -60, 0, 2, -30, 'dB'],
      ['低通截止频率', 300, 7500, 100, 4500, 'Hz'],
    ],
    run: ([d, n, c], s) => {
      const a = s.a,
        rng = gaussian(s.seed),
        b = lowpass(a, c),
        vol = rms(a) * gain(n);
      const y = b.map((_, i) => (b[i - d * 16] || 0) + rng() * vol);
      const env = outline(a, 150),
        processed = outline(y, 150);
      return {
        plots: [chart('每 20 ms 的 RMS', 's', 0, 3, { 参考: env, 处理: processed })],
        audio: { 参考: [a], 处理: [y] },
        note:
          '未对齐波形信噪比 ' +
          num(db(rms(a) / Math.max(1e-10, rms(a.map((v, i) => v - y[i])))), 1) +
          ' dB，包络相关 ' +
          num(corr(env, processed), 3) +
          '。二者均在播放缩放前计算。',
      };
    },
  },
};
