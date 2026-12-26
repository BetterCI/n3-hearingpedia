import {
  type Spec,
  wave,
  gate,
  signal,
  fs,
  num,
  random,
  level,
  chart,
  outline,
  grid,
  sine,
  gauss,
  gain,
  tau,
  range,
} from './core.ts';

const rad = Math.PI / 180;
function source(az: number, el = 0) {
  return [
    Math.sin(az * rad) * Math.cos(el * rad),
    Math.sin(el * rad),
    -Math.cos(az * rad) * Math.cos(el * rad),
  ];
}
const plane = (a: number, b: number) => ({
  ...chart('拖动声源 · 水平截面', '左右 / m', -3, 3, { 声源: [b], 听者: [0] }, [-3, 3]),
  points: true,
  positions: [[a], [0]],
});
export const space: Record<string, Spec> = {
  hrtf: {
    speech: 1,
    knobs: [
      ['水平方位', -180, 180, 5, -60, '°'],
      ['仰角', -75, 75, 5, 15, '°'],
      ['半径', 0.5, 3, 0.1, 1.8, 'm'],
    ],
    run: ([a, e, r], s) => {
      const xyz = source(a, e).map((x) => x * r);
      return {
        plots: [
          plane(xyz[0], -xyz[2]),
          chart('声源相对高度 / m', '距听者 / m', 0, r, { 高度: [0, xyz[1]] }, [-3, 3]),
        ],
        spatial: [xyz],
        audio: { 空间语音: [s.a], 原始单声道: [s.a] },
        note:
          '上方为正前，右方为正角度。声源坐标（右、上、前）= ' +
          [xyz[0], xyz[1], -xyz[2]].map((v) => num(v)).join('、') +
          ' m。保持增益固定，半径只改变示意位置。',
      };
    },
  },
  cocktail: {
    speech: 2,
    knobs: [
      ['目标方向', -90, 90, 5, -45, '°'],
      ['干扰方向', -90, 90, 5, 45, '°'],
      ['混合前信噪比', -12, 12, 1, 0, 'dB'],
    ],
    run: ([a, b, snr], s) => {
      const x = level(s.a),
        y = level(s.b, gain(-snr));
      return {
        plots: [
          chart('两段语音的包络', 's', 0, 3, { 目标: outline(x), 干扰: outline(y) }),
          chart('两个输入方位', '方位 / °', -90, 90, {
            目标: grid(181, (u) => gauss((u * 180 - 90 - a) / 2)),
            干扰: grid(181, (u) => gauss((u * 180 - 90 - b) / 2)),
          }),
        ],
        audio: { 空间混合: [x, y], 目标: [x], 干扰: [y] },
        spatial: [source(a), source(b)],
        note: '两路各用一个 HRTF 节点。信噪比按渲染前全段数字 RMS 设定。目标和干扰按钮提供单声道参照。',
      };
    },
  },
  beam: {
    knobs: [
      ['阵元数', 2, 16, 1, 6],
      ['阵元间距', 1, 15, 0.5, 5, 'cm'],
      ['频率', 300, 8000, 100, 3000, 'Hz'],
      ['指向角', -85, 85, 1, 0, '°'],
      ['声源角度', -90, 90, 1, 35, '°'],
    ],
    run: ([n, d, f, a, b]) => {
      const pattern = (angle: number) => {
        const phase = ((tau * f * d) / 34300) * (Math.sin(angle * rad) - Math.sin(a * rad));
        let x = 0,
          y = 0;
        for (let k = 0; k < n; k++) {
          x += Math.cos(phase * k);
          y += Math.sin(phase * k);
        }
        return Math.max(-50, 20 * Math.log10(Math.hypot(x, y) / n));
      };
      return {
        plots: [
          chart(
            '延迟求和方向图 · dB',
            '声源方位 / °',
            -90,
            90,
            {
              方向响应: grid(721, (x) => pattern(x * 180 - 90)),
              声源标记: grid(721, (x) => -50 + 50 * gauss((x * 180 - 90 - b) / 0.6)),
            },
            [-50, 1],
          ),
          chart('对准目标所需相对补偿量', '阵元编号', 1, n, {
            微秒: range(n, (i) => ((i * d) / 34300) * Math.sin(a * rad) * 1e6),
          }),
        ],
        note:
          '声源位置的相对增益为 ' +
          num(pattern(b), 1) +
          ' dB。按等距直线阵列、平面波、声速 343 m/s 计算，0° 正对阵列。点击上图切换声源角度。',
      };
    },
  },
  doppler: {
    knobs: [
      ['发射频率', 200, 1200, 25, 600, 'Hz'],
      ['匀速通过', 2, 80, 1, 30, 'm/s'],
      ['最近距离', 1, 60, 1, 6, 'm'],
    ],
    run: ([f, v, d]) => {
      const emission = (t: number) =>
        (t - Math.sqrt(((v * t) / 343) ** 2 + (1 - (v / 343) ** 2) * (d / 343) ** 2)) / (1 - (v / 343) ** 2);
      const heard = (t: number) => (f * (emission(t + 0.0001) - emission(t))) / 0.0001;
      return {
        plots: [
          chart('接收频率 / Hz', '接收时间 / s', -2, 2, {
            接收: grid(401, (x) => heard(4 * x - 2)),
            发射: [f, f],
          }),
        ],
        audio: {
          经过: [wave(4, (t) => sine(f, emission(t - 2)) * gate(t, 4, 0.1))],
          静止: [wave(4, (t) => sine(f, t) * gate(t, 4, 0.1))],
        },
        note:
          '声源在发射时刻 0 经过最近点，声音经过 ' +
          num((1000 * d) / 343, 1) +
          ' ms 到达。按传播时间反求发射相位，仅演示频率变化。',
      };
    },
  },
  distance: {
    speech: 1,
    knobs: [
      ['距离', 1, 12, 0.5, 4, 'm'],
      ['反射尾声相对 1 m 直达声', -28, -3, 1, -14, 'dB'],
      ['总电平', ['随距离变化', '匹配到参考'], 0],
    ],
    run: ([distance, tail, match], s) => {
      const x = level(s.a);
      const reverb = level(
        x.map((_, i) => [317, 579, 870, 1218, 1831, 3013].reduce((sum, k) => sum + (x[i - k] || 0), 0)),
        gain(tail),
      );
      const mix = (d: number) => {
        const y = x.map((v, i) => v / d + reverb[i]);
        return match ? level(y) : y;
      };
      return {
        plots: [
          chart('相对 1 m 幅度 / dB', '距离 / m', 1, 12, {
            直达声: grid(201, (x) => -20 * Math.log10(1 + 11 * x)),
            反射声: [tail, tail],
          }),
        ],
        audio: { 当前距离: [mix(distance)], 一米参考: [mix(1)] },
        note:
          '直达与反射的 RMS 比为 ' +
          num(-20 * Math.log10(distance) - tail, 1) +
          ' dB。两种试听共用一个数字缩放系数。',
      };
    },
  },
  echolocation: {
    knobs: [
      ['反射面距离', 0.5, 35, 0.5, 8, 'm'],
      ['回声相对强度', -24, -2, 1, -10, 'dB'],
    ],
    run: ([d, amp], s) => {
      const rng = random(s.seed),
        pulse = wave(0.005, (t) => gate(t, 0.005, 0.001) * (rng() - 0.5));
      const delay = Math.round(((2 * d) / 343) * fs),
        y = signal(fs * 3, (i) => (pulse[i % fs] || 0) + gain(amp) * (pulse[(i % fs) - delay] || 0));
      return {
        plots: [chart('发声和回声', 'ms', 0, 220, { 波形: y.slice(0, 3521) })],
        audio: { 发出探测声: [y] },
        note:
          '延迟约为 ' +
          num((2000 * d) / 343, 1) +
          ' ms，即两倍距离除以 343 m/s。信号重复三次，反射强度独立调节。',
      };
    },
  },
};
