import {
  type Spec,
  type State,
  chart,
  heat,
  clamp,
  db,
  gauss,
  grid,
  range,
  num,
  outline,
  sine,
} from './core.ts';
import { bank, lowpass, vocode } from './dsp.ts';

const pulse = (t: number, start: number) => +(t >= start && t < start + 0.18);
function simulateCI([m, n, hz, width, mu, mapping, cycle = 801]: number[], s: State) {
  n = Math.min(n, m);
  const bands = bank(s.a, m, hz);
  const times = 300;
  // 800 cycles/s, displayed in 10 ms bins (8 consecutive cycles).
  const raw = bands.map((b) => range(times * 8, (i) => b.env[i * 20]));
  const salience = raw.map((row) =>
    row.map((v) => Math.log1p(mu * clamp((db(v / 0.25) + 50) / 50)) / Math.log1p(mu)),
  );
  const chosen = raw.map(() => new Array<number>(times).fill(0));
  const full = raw.map(() => new Array<number>(times).fill(0));
  const selected = range(m, () => 0);
  const order: number[] = [];
  for (let j = 0; j < times * 8; j++) {
    const keep = range(m, (i) => i)
      .sort((a, b) => raw[b][j] - raw[a][j] || a - b)
      .slice(0, n);
    if (j === cycle - 1) {
      order.push(...keep);
      for (const index of keep) selected[index] = salience[index][j];
    }
    for (let i = 0; i < m; i++) {
      const v = salience[i][j] / 8;
      full[i][j >> 3] += v;
      if (keep.includes(i)) chosen[i][j >> 3] += v;
    }
  }
  const field = chosen.map((_, i) =>
    range(times, (t) => chosen.reduce((v, row, k) => v + row[t] * gauss((i - k - mapping) / width), 0)),
  );
  const nerve = field.map((row) => row.map((v) => 1 - Math.exp(-v)));
  return {
    plots: [
      heat(
        '分析带包络 · 每 10 ms',
        's',
        3,
        bands.map((b) => outline(b.env, times)),
        '低频 → 高频',
      ),
      heat('压缩后全通道基线', 's', 3, full, '电极位置'),
      heat('选择后 · 每八轮平均', 's', 3, chosen, '电极位置'),
      chart(
        '第 ' + cycle + ' 轮 · ' + num((cycle - 1) * 1.25) + ' ms',
        '通道',
        1,
        m,
        { 压缩后: salience.map((row) => row[cycle - 1]), 选中后: selected },
        [0, 1],
      ),
      heat('空间扩散与位置偏移', 's', 3, field, '位置'),
      heat('饱和响应 1 − exp(−x)', 's', 3, nerve, '相对群体响应'),
    ],
    audio: { 输入语音: [s.a] },
    note:
      '每轮选 ' +
      n +
      ' / ' +
      m +
      '，共 2,400 轮。第 ' +
      cycle +
      ' 轮按原始包络由强到弱选中 ' +
      order.map((i) => 'E' + (i + 1)).join('、') +
      '。同值优先低序号，选中时幅度也可能为零。按 200–6,000 Hz 对数分频和整流低通估计包络，采用无量纲对数压缩和高斯扩散。试听仅提供输入语音。',
  };
}

export const devices: Record<string, Spec> = {
  'virtual-ci': {
    speech: 1,
    knobs: [
      ['分析带数 M', 4, 16, 1, 8],
      ['保留数 N（上限为 M）', 1, 16, 1, 4],
      ['包络低通', 30, 300, 10, 160, 'Hz'],
      ['空间扩散 σ', 0.2, 3, 0.1, 0.8, '通道'],
      ['压缩系数 μ', 1, 50, 1, 20],
      ['位置偏移', -3, 3, 0.5, 0, '通道'],
      ['查看单轮', 1, 2400, 1, 801, '轮'],
    ],
    run: simulateCI,
  },
  'virtual-cochlea': {
    speech: 1,
    knobs: [
      ['中耳高通转折', 100, 1000, 50, 350, 'Hz'],
      ['主动增益上限', 0, 30, 1, 15, 'dB'],
      ['适应程度', 0, 1, 0.05, 0.6],
      ['观察频带', 1, 16, 1, 6],
    ],
    run: ([hz, g, k, channel], s) => {
      const low = lowpass(s.a, hz),
        middle = lowpass(
          s.a.map((v, i) => v - low[i]),
          5500,
        );
      const bands = bank(middle, 16, 160),
        passive = bands.map((b) => outline(b.audio, 300));
      const active = passive.map((row) => row.map((v) => v * 10 ** (g / 20 / (1 + v / 0.03))));
      const receptor = active.map((row) => row.map((v) => v / (0.06 + v)));
      const response = receptor.map((row) => {
        let available = 1;
        return row.map((x) => {
          const y = available * x;
          available = clamp(available + (1 - available) * 0.12 - k * y * 0.48);
          return y;
        });
      });
      const b = bands[channel - 1];
      return {
        plots: [
          chart('中耳高通与低通 · 短时 RMS', 's', 0, 3, { 输入: outline(s.a), 滤波: outline(middle) }),
          heat('被动分频 · 16 带', 's', 3, passive, '200–6,000 Hz'),
          heat('加入随幅度衰减的增益', 's', 3, active, '低频 → 高频'),
          heat('毛细胞饱和转换', 's', 3, receptor, '低频 → 高频'),
          heat('适应后的相对神经活动', 's', 3, response, '低频 → 高频'),
          chart(
            '第 ' + channel + ' 带 · 相对活动',
            's',
            0,
            3,
            { 转换: receptor[channel - 1], 适应: response[channel - 1] },
            [0, 1],
          ),
        ],
        audio: { 输入: [s.a], 中耳滤波: [middle], 单带: [b.audio] },
        note:
          '第 ' +
          channel +
          ' 带约为 ' +
          Math.round(b.l) +
          '–' +
          Math.round(b.h) +
          ' Hz。每 10 ms 更新一次简化资源池，模拟适应。各热图单独归一化，请用末图比较实际数值。',
      };
    },
  },
  spread: {
    knobs: [
      ['位置间隔', 0, 8, 0.1, 2, '相对单位'],
      ['扩散宽度 σ', 0.2, 3, 0.1, 1],
    ],
    run: ([d, w]) => {
      const a = grid(401, (x) => gauss((x * 24 - 12 + d / 2) / w)),
        b = a.slice().reverse();
      const overlap = a.map((v, i) => Math.min(v, b[i]));
      return {
        plots: [
          chart('两个位置的相对场', '位置', -12, 12, { 左: a, 右: b, 交集: overlap }),
          chart('叠加场', '位置', -12, 12, { 叠加: a.map((v, i) => v + b[i]) }),
        ],
        note:
          '窗口内交集面积为单侧面积的 ' +
          num((100 * overlap.reduce((x, y) => x + y)) / a.reduce((x, y) => x + y), 1) +
          '%。采用等高、等宽的高斯分布。',
      };
    },
  },
  mismatch: {
    speech: 1,
    knobs: [
      ['合成频移', -12, 12, 1, 5, '半音'],
      ['通道数', 3, 16, 1, 8],
    ],
    run: ([d, m], s) => {
      const same = vocode(s.a, m, 150, 0, 200, 3500, 0),
        shifted = vocode(s.a, m, 150, 0, 200, 3500, d);
      const centers = range(m, (k) => 200 * (3500 / 200) ** ((k + 0.5) / m));
      return {
        plots: [
          chart('通道中心频率 / Hz', '通道', 1, m, {
            分析: centers,
            合成: centers.map((v) => v * 2 ** (d / 12)),
          }),
          heat(
            '各带包络 · 两种条件共用',
            's',
            3,
            same.envelopes.map((a) => outline(a)),
            '低频 → 高频',
          ),
        ],
        audio: { 零移位: [same.y], 移位: [shifted.y], 输入: [s.a] },
        note:
          '分析范围 200–3,500 Hz，正弦载波频率乘以 ' + num(2 ** (d / 12), 3) + '。声学频移仅演示线索改变。',
      };
    },
  },
  'programmable-vocoder': {
    speech: 1,
    knobs: [
      ['通道数', 1, 20, 1, 8],
      ['包络低通', 10, 400, 10, 150, 'Hz'],
      ['载波', ['正弦', '带通噪声'], 1],
      ['下限', 100, 900, 50, 200, 'Hz'],
      ['上限', 1500, 7500, 100, 6000, 'Hz'],
    ],
    run: ([m, h, c, l, u], s) => {
      const { y, envelopes } = vocode(s.a, m, h, c, l, u, 0);
      return {
        plots: [
          heat(
            '各带包络',
            's',
            3,
            envelopes.map((a) => outline(a)),
            '低频 → 高频',
          ),
          chart('重合成前后短时 RMS', 's', 0, 3, { 输入: outline(s.a), 重合成: outline(y) }),
        ],
        audio: { 合成: [y], 参考: [s.a] },
        note:
          '按对数等距划带，带通滤波、全波整流、两级一阶低通。包络乘以各带单位 RMS 载波后求和并匹配输入整体 RMS。各带边界（Hz）为 ' +
          range(m + 1, (i) => Math.round(l * (u / l) ** (i / m))).join('、') +
          '。',
      };
    },
  },
  steering: {
    knobs: [
      ['右侧权重', 0, 1, 0.01, 0.35],
      ['场宽 σ', 0.12, 1, 0.01, 0.45],
    ],
    run: ([w, s]) => {
      const a = grid(501, (x) => (1 - w) * gauss((x * 7 - 3) / s)),
        b = grid(501, (x) => w * gauss((x * 7 - 4) / s));
      const sum = a.map((v, i) => v + b[i]);
      return {
        plots: [chart('相邻位置 0 和 1 的加权分布', '相对位置', -3, 4, { 叠加: sum, 位置零: a, 位置一: b })],
        note:
          '无限对称场的重心为 ' +
          num(w) +
          '，采样峰位置约 ' +
          num((7 * sum.indexOf(Math.max(...sum))) / 500 - 3) +
          '。峰值并列时取左峰。',
      };
    },
  },
  'fine-coding': {
    knobs: [
      ['正弦频率', 100, 600, 10, 300, 'Hz'],
      ['初相位', 0, 330, 30, 60, '°'],
      ['固定轮次率', 400, 1200, 100, 800, '轮/s'],
    ],
    run: ([f, p, r]) => {
      const phase = p / 360;
      return {
        plots: [
          chart('低频带输入', 'ms', 0, 20, { 波形: grid(1001, (x) => sine(f, x * 0.02 + phase / f)) }),
          chart('上排固定时钟 · 下排过零事件', 'ms', 0, 20, {
            固定: grid(1001, (x) => 1.3 + 0.8 * pulse((x * 20) % (1000 / r), 0)),
            过零: grid(1001, (x) => 0.8 * pulse((x * 20 + (phase * 1000) / f) % (1000 / f), 0)),
          }),
        ],
        note:
          '固定时钟间隔 ' +
          num(1000 / r, 3) +
          ' ms，正向过零间隔 ' +
          num(1000 / f, 3) +
          ' ms。线条宽度只用于显示。',
      };
    },
  },
  'electric-range': {
    knobs: [
      ['相对下界', 0, 0.45, 0.01, 0.1],
      ['相对上界', 0.5, 1, 0.01, 0.9],
      ['压缩系数', 0, 100, 1, 20],
    ],
    run: ([l, u, k]) => {
      const f = (x: number) => l + (u - l) * (k ? Math.log1p(k * x) / Math.log1p(k) : x);
      return {
        plots: [
          chart('压缩映射', '归一化输入', 0, 1, { 曲线: grid(201, f), 线性: [l, u] }, [0, 1]),
          chart(
            '相同包络的映射前后',
            '时间 / s',
            0,
            1,
            { 输入: grid(301, (x) => sine(2, x) ** 2), 输出: grid(301, (x) => f(sine(2, x) ** 2)) },
            [0, 1],
          ),
        ],
        note: '输入 0.5 时输出 ' + num(f(0.5), 3) + '。下界只表示数学映射端点，不包含静音停发规则。',
      };
    },
  },
  'bilateral-ci': {
    knobs: [
      ['右侧通道偏移', -3, 3, 1, 1],
      ['右侧时钟差', -600, 600, 25, 200, 'μs'],
      ['左侧通道', 4, 9, 1, 6],
    ],
    run: ([offset, d, ch]) => {
      const raster = (channel: number, delay: number) =>
        Array.from({ length: 12 }, (_, i) =>
          grid(601, (t) => (i === channel - 1 ? pulse((7.5 * t + 0.625 - delay / 1000) % 1.25, 0) : 0)),
        );
      return {
        plots: [
          heat('左侧时隙', 'ms', 7.5, raster(ch, 0), 'E1 → E12'),
          heat('右侧时隙', 'ms', 7.5, raster(ch + offset, d), 'E1 → E12'),
        ],
        note:
          '左侧 E' +
          ch +
          '，右侧 E' +
          (ch + offset) +
          '。每 1.25 ms 一个事件，右侧相对时间差 ' +
          d +
          ' μs，标记宽度仅示意。',
      };
    },
  },
  poles: {
    knobs: [
      ['极点半径', 0, 0.98, 0.01, 0.86],
      ['极点角度', 0, 180, 1, 50, '°'],
      ['零点半径', 0, 1.5, 0.01, 0.95],
      ['零点角度', 0, 180, 1, 115, '°'],
      ['拖动对象', ['极点', '零点'], 0],
    ],
    run: ([r, p, z, q]) => {
      const angle = (deg: number) => (deg * Math.PI) / 180;
      const coeff = (a: number, t: number) => [1, -2 * a * Math.cos(angle(t)), a * a];
      const a = coeff(r, p),
        b = coeff(z, q);
      const response = (v: number[], t: number) => [
        v[0] + v[1] * Math.cos(t) + v[2] * Math.cos(2 * t),
        -v[1] * Math.sin(t) - v[2] * Math.sin(2 * t),
      ];
      const values = Array.from({ length: 401 }, (_, i) => {
        const t = (i * Math.PI) / 400,
          [x, y] = response(b, t),
          [u, v] = response(a, t);
        return [
          Math.max(-80, db(Math.hypot(x, y) / Math.hypot(u, v))),
          Math.atan2(y * u - x * v, x * u + y * v),
        ];
      });
      const impulse: number[] = [];
      for (let k = 0; k < 96; k++)
        impulse.push((b[k] || 0) - a[1] * (impulse[k - 1] || 0) - a[2] * (impulse[k - 2] || 0));
      return {
        plots: [
          {
            ...chart(
              '共轭极点与零点 · 复平面',
              '实部',
              -1.5,
              1.5,
              {
                极点: [r * Math.sin(angle(p)), -r * Math.sin(angle(p))],
                零点: [z * Math.sin(angle(q)), -z * Math.sin(angle(q))],
              },
              [-1.5, 1.5],
            ),
            points: true,
            positions: [
              [r * Math.cos(angle(p)), r * Math.cos(angle(p))],
              [z * Math.cos(angle(q)), z * Math.cos(angle(q))],
            ],
          },
          chart('幅度响应 / dB', '归一化角频率 × π', 0, 1, { 幅度: values.map((v) => v[0]) }),
          chart('主值相位 / rad', '归一化角频率 × π', 0, 1, { 相位: values.map((v) => v[1]) }),
          chart('冲激响应', '样本', 0, 95, { 冲激: impulse }),
        ],
        note:
          '分子系数 ' +
          b.map((v) => num(v, 3)).join('，') +
          '。分母系数 ' +
          a.map((v) => num(v, 3)).join('，') +
          '。幅度零点处的相位没有定义。',
      };
    },
  },
};
