import {
  type Spec,
  chart,
  heat,
  range,
  grid,
  num,
  tau,
  db,
  gauss,
  gaussian,
  sine,
  outline,
  corr,
  rms,
} from './core.ts';

const bell = (x: number, m: number, w: number) => gauss((x - m) / w);
const freq = (x: number) => 125 * 64 ** x;
const oct = (f: number, c: number) => Math.log2(f / c);
export const physiology: Record<string, Spec> = {
  spikes: {
    knobs: [
      ['输入驱动', 0, 50, 1, 26, '相对单位'],
      ['漏电导', 0.5, 2, 0.1, 1],
      ['初始膜电位', -80, -51, 1, -65, 'mV'],
      ['不应期', 1, 8, 1, 3, 'ms'],
    ],
    run: ([drive, g, start, refractory]) => {
      let v = start,
        until = 0,
        count = 0;
      const trace = range(1501, (i) => {
        const t = i / 10;
        if (t < until) return -65;
        v += (0.1 * (-g * (v + 65) + (t >= 15 && t < 125 ? drive : 0))) / 15;
        if (v >= -50) {
          count++;
          v = -65;
          until = t + refractory;
          return 15;
        }
        return v;
      });
      return {
        plots: [chart('膜电位 · mV', 'ms', 0, 150, { 膜电位: trace, 阈值: [-50, -50] }, [-85, 20])],
        note:
          '驱动从 15 到 125 ms，共触发 ' +
          count +
          ' 次。越过 −50 mV 后复位至 −65 mV，图中峰高仅用于标记事件。',
      };
    },
  },
  adaptation: {
    knobs: [
      ['刺激时长', 20, 200, 5, 80, 'ms'],
      ['间隔', 5, 350, 5, 40, 'ms'],
      ['恢复常数', 10, 400, 10, 120, 'ms'],
    ],
    run: ([d, g, tauR]) => {
      const len = 2 * d + g + 60;
      let pool = 1;
      const stim = range(len, (i) => +(i < d || (i >= d + g && i < 2 * d + g)));
      const rate = stim.map((on) => {
        const r = on * pool;
        pool += on ? (0.25 - pool) / 22 : (1 - pool) / tauR;
        return r;
      });
      return {
        plots: [chart('相对放电率与输入', 'ms', 0, len - 1, { 响应: rate, 输入: stim })],
        note:
          '第二次起始响应为第一次的 ' +
          num(rate[d + g] * 100, 1) +
          '%。模型在刺激期间趋向 0.25，间隔中指数恢复至 1。',
      };
    },
  },
  population: {
    knobs: [
      ['低频分量', 250, 2000, 50, 800, 'Hz'],
      ['两音间隔', 0, 24, 1, 7, '半音'],
      ['调谐宽度 σ', 0.08, 1, 0.02, 0.24, '倍频程'],
    ],
    run: ([a, g, s]) => {
      const b = a * 2 ** (g / 12),
        one = (c: number) => grid(240, (x) => gauss(oct(freq(x), c) / s));
      const aa = one(a),
        bb = one(b);
      return {
        plots: [
          chart('按特征频率排列的群体响应', '相对 125 Hz 的倍频程', 0, 6, {
            双音: aa.map((v, i) => v + bb[i]),
            低频: aa,
            高频: bb,
          }),
        ],
        note:
          '输入 ' + a + ' Hz 和 ' + num(b, 1) + ' Hz。各单元在对数频率轴上呈高斯调谐，这里假定响应线性相加。',
      };
    },
  },
  abr: {
    knobs: [
      ['叠加次数', 1, 512, 1, 64, '次'],
      ['单次噪声标准差', 0.1, 4, 0.1, 1.5],
      ['目标幅度', 0, 2, 0.1, 1],
    ],
    run: ([n, s, a], state) => {
      const rng = gaussian(state.seed);
      const ref = grid(
        301,
        (x) =>
          a *
          [1.6, 3.6, 5.7].reduce(
            (sum, t, i) =>
              sum + (0.55 + 0.2 * i) * (bell(x * 10, t, 0.14) - 0.6 * bell(x * 10, t + 0.35, 0.2)),
            0,
          ),
      );
      const avg = ref.map(() => 0),
        single = ref.slice();
      for (let k = 0; k < n; k++)
        ref.forEach((v, i) => {
          const z = v + s * rng();
          if (!k) single[i] = z;
          avg[i] += z / n;
        });
      return {
        plots: [
          chart('单次模拟记录', 'ms', 0, 10, { 单次: single }),
          chart('叠加结果 · 相对幅度', 'ms', 0, 10, { 均值: avg, 无噪模板: ref }),
        ],
        note:
          '平均后残差 RMS 为 ' +
          num(rms(avg.map((v, i) => v - ref[i])), 3) +
          '，独立噪声的理论标准差为 ' +
          num(s / Math.sqrt(n), 3) +
          '。峰位为合成示意，不对应个体记录。',
      };
    },
  },
  ffr: {
    knobs: [
      ['重复频率', 80, 400, 10, 160, 'Hz'],
      ['固定延迟', 0, 15, 0.5, 6, 'ms'],
      ['试次抖动 σ', 0, 4, 0.1, 0.4, 'ms'],
    ],
    run: ([f, d, j], s) => {
      const rng = gaussian(s.seed),
        delays = range(80, () => d + j * rng());
      const avg = grid(
        501,
        (x) => delays.reduce((v, t) => v + sine(f, (x * 50 - t) / 1000), 0) / delays.length,
      );
      return {
        plots: [
          chart(
            '稳态输入与 80 次平均响应',
            'ms',
            0,
            50,
            { 输入: grid(501, (x) => sine(f, x * 0.05)), 平均: avg },
            [-1.1, 1.1],
          ),
        ],
        note:
          '本次叠加的峰值幅度为 ' +
          num(Math.max(...avg)) +
          '。固定延迟只平移稳态正弦，随机时延会造成相位抵消。',
      };
    },
  },
  'eeg-tracking': {
    speech: 1,
    knobs: [
      ['模拟延迟', 0, 300, 10, 120, 'ms'],
      ['噪声强度', 0, 5, 0.1, 0.6],
    ],
    run: ([d, noise], s) => {
      const env = outline(s.a, 300),
        rng = gaussian(s.seed),
        x = env.map((v) => v / Math.max(1e-9, rms(env)));
      const y = x.map((_, i) => (x[i - d / 10] || 0) + noise * rng());
      const cc = range(51, (k) => corr(x.slice(0, 250), y.slice(k, k + 250)));
      return {
        plots: [
          chart('每 10 ms 的语音能量轮廓与模拟 EEG', 's', 0, 2.99, { 包络: x, 响应: y }),
          chart('延迟互相关', 'ms', 0, 500, { 相关: cc }, [-1, 1]),
        ],
        note: '相关峰位于 ' + 10 * cc.indexOf(Math.max(...cc)) + ' ms。所有候选延迟使用同样长的比较窗口。',
      };
    },
  },
  locking: {
    knobs: [
      ['频率', 100, 800, 50, 250, 'Hz'],
      ['时间抖动 σ', 0, 3, 0.05, 0.35, 'ms'],
      ['事件数', 10, 300, 10, 80],
    ],
    run: ([f, j, n], s) => {
      const rng = gaussian(s.seed),
        ph = range(n, () => (((0.5 + ((j * f) / 1000) * rng()) % 1) + 1) % 1);
      const hist = range(24, () => 0),
        train = range(720, () => 0);
      let re = 0,
        im = 0;
      ph.forEach((p, i) => {
        hist[Math.floor(p * 24)]++;
        re += Math.cos(tau * p);
        im += Math.sin(tau * p);
        if (i < 10) train[Math.floor((i + p) * 72)] = 1;
      });
      return {
        plots: [
          chart('前十周期的事件', 'ms', 0, 10000 / f, { 事件: train }),
          chart('周期直方图 · 24 个箱', '相位 / °', 7.5, 352.5, { 次数: hist }),
        ],
        note:
          '向量强度 ' +
          num(Math.hypot(re, im) / n, 3) +
          '。每周期产生一个事件，时间抖动折回周期内。1 表示各次事件相位相同。',
      };
    },
  },
  tuning: {
    knobs: [
      ['特征频率', 250, 6000, 50, 1500, 'Hz'],
      ['输入相对水平', 0, 60, 1, 25, 'dB'],
      ['两侧斜率', 10, 80, 5, 40, 'dB/倍频程'],
    ],
    run: ([c, l, k]) => {
      const threshold = grid(301, (x) => k * Math.abs(oct(freq(x), c)));
      return {
        plots: [
          chart('固定准则下的相对阈值 / dB', '倍频程', 0, 6, { 阈值: threshold, 输入: [l, l] }),
          chart(
            '相对响应率',
            '倍频程',
            0,
            6,
            { 响应: threshold.map((v) => 1 / (1 + Math.exp((v - l) / 5))) },
            [0, 1],
          ),
        ],
        note: '横轴 0 对应 125 Hz，每格频率翻倍。用 V 形阈值和 S 形增长函数演示同一单元的两种观察方式。',
      };
    },
  },
  jeffress: {
    knobs: [
      ['右耳延迟', -700, 700, 10, 320, 'μs'],
      ['中心频率', 200, 3000, 100, 1500, 'Hz'],
      ['频率标准差', 0, 1400, 50, 150, 'Hz'],
    ],
    run: ([d, f, s]) => {
      const response = grid(401, (x) => {
        const t = (2000 * x - 1000 - d) * 1e-6;
        return Math.cos(tau * f * t) * gauss(tau * s * t);
      });
      return {
        plots: [
          chart('延迟线阵列的归一化互相关', '补偿延迟 / μs', -1000, 1000, { 符合度: response }, [-1, 1]),
        ],
        note:
          '匹配的补偿延迟为 ' +
          d +
          ' μs。用高斯频谱的相关函数代替生物符合检测器。频宽降到零时，其他等高峰间隔 ' +
          num(1e6 / f, 1) +
          ' μs。',
      };
    },
  },
  strf: {
    knobs: [
      ['扫频跨度', 2, 11, 1, 10, '通道'],
      ['画笔', ['兴奋', '抑制', '擦除'], 0],
    ],
    run: ([span], s) => {
      const output = (dir: number) =>
        range(
          61,
          (t) =>
            s.pixels.reduce(
              (v, row, j) =>
                v + row.reduce((a, w, i) => a + w * bell(j, 5.5 + dir * span * ((t + i) / 79 - 0.5), 0.7), 0),
              0,
            ) / 20,
        );
      return {
        plots: [
          heat('感受野 · 正权重与负权重', '时间格', 20, s.pixels, '12 个频带，低 → 高'),
          chart('滑动点积 · 相对输出', '起始格', 0, 60, { 上扫: output(1), 下扫: output(-1) }),
        ],
        note: '横轴从早到晚。将 12 × 20 个权重与每个扫频窗口相乘后求和，再除以 20。可在上图直接修改权重。',
      };
    },
  },
  'active-cochlea': {
    knobs: [
      ['输入相对水平', 0, 80, 1, 35, 'dB'],
      ['最大主动增益', 0, 50, 1, 35, 'dB'],
      ['中心频率', 300, 5000, 100, 1600, 'Hz'],
    ],
    run: ([l, g, f]) => {
      const boost = g / (1 + Math.exp((l - 40) / 10));
      const passive = grid(241, (x) => l - 16 * Math.abs(4 * x - 2));
      const active = passive.map((v, i) => v + boost * gauss((i / 60 - 2) / 0.36));
      return {
        plots: [chart('相对响应水平 / dB', '相对中心的倍频程', -2, 2, { 主动: active, 被动: passive })],
        note:
          f +
          ' Hz 处的额外增益为 ' +
          num(boost, 1) +
          ' dB。主动项集中在中心附近，随输入升高而衰减。这是示意增益曲线，不是耳蜗力学求解。',
      };
    },
  },
  dpoae: {
    knobs: [
      ['f₁', 500, 2400, 50, 1000, 'Hz'],
      ['频率比 f₂ / f₁', 1.08, 1.4, 0.01, 1.22],
      ['三次项系数', 0, 0.4, 0.01, 0.16],
    ],
    run: ([a, r, k]) => {
      const b = a * r,
        c = 2 * a - b,
        d = 2 * b - a;
      const input = grid(801, (x) => 0.5 * (sine(a, x * 0.008) + sine(b, x * 0.008)));
      const amp = (3 * k) / 32;
      const lines = range(601, () => 0);
      for (const [f, v] of [
        [a, 0.5 - (9 * k) / 32],
        [b, 0.5 - (9 * k) / 32],
        [c, amp],
        [d, amp],
      ])
        lines[Math.round((f / (a * 2)) * 600)] += v;
      return {
        plots: [
          chart('三次非线性 y = x − kx³', 'ms', 0, 8, {
            输出: input.map((v) => v - k * v ** 3),
            输入: input,
          }),
          chart('两原频与两个三阶差频 · 相对幅度', 'Hz', 0, 2 * a, { 谱线: lines }),
        ],
        note:
          '2f₁−f₂ = ' +
          num(c, 1) +
          ' Hz，2f₂−f₁ = ' +
          num(d, 1) +
          ' Hz。两条差频幅度均为 ' +
          num(amp, 4) +
          '。模型仅演示非线性互调，省略和频与三倍频。',
      };
    },
  },
  transduction: {
    knobs: [
      ['静息工作点', -3, 3, 0.1, -1],
      ['偏转幅度', 0.1, 5, 0.1, 2],
      ['平滑时间常数', 0.1, 5, 0.1, 1, 'ms'],
    ],
    run: ([b, a, t]) => {
      const open = (x: number) => 1 / (1 + Math.exp(-x));
      const p = grid(501, (x) => open(b + a * sine(5, x)));
      let v = open(b);
      return {
        plots: [
          chart('开放概率', '相对偏转', -5, 5, { 概率: grid(201, (x) => open(b + 10 * x - 5)) }, [0, 1]),
          chart(
            '五个周期内的转换',
            'ms',
            0,
            20,
            { 开放概率: p, 相对电位: p.map((x) => (v += (x - v) * (1 - Math.exp(-0.04 / t)))) },
            [0, 1],
          ),
        ],
        note:
          '静息开放概率 ' +
          num(open(b)) +
          '，正负峰分别为 ' +
          num(open(b + a)) +
          ' 和 ' +
          num(open(b - a)) +
          '。电位取概率的一阶低通示意。',
      };
    },
  },
  'middle-ear': {
    knobs: [
      ['相对质量', 0.2, 3, 0.1, 1],
      ['相对刚度', 0.2, 3, 0.1, 1],
      ['相对阻尼', 0.1, 3, 0.1, 0.5],
    ],
    run: ([m, k, d]) => ({
      plots: [
        chart('归一化速度传递幅度 / dB', 'Hz', 50, 4000, {
          响应: grid(401, (x) => {
            const f = 0.05 + 3.95 * x;
            return db(f / Math.hypot(k - m * f * f, d * f));
          }),
        }),
      ],
      note:
        '设单位质量、单位刚度时的共振频率为 1 kHz，此时速度峰在 ' +
        num(1000 * Math.sqrt(k / m), 1) +
        ' Hz。阻尼控制峰值和峰宽。',
    }),
  },
  synapse: {
    knobs: [
      ['释放速率', 1, 100, 1, 32, '/s'],
      ['补充时间', 10, 500, 10, 120, 'ms'],
      ['刺激时长', 20, 300, 10, 150, 'ms'],
    ],
    run: ([k, t, d]) => {
      let pool = 1,
        post = 0;
      const available: number[] = [],
        response: number[] = [];
      const released = range(501, (i) => {
        available.push(pool);
        const rate = i >= 20 && i < 20 + d ? pool * k : 0;
        pool += (1 - pool) / t - rate / 1000;
        post += (rate - post) / 8;
        response.push(post);
        return rate;
      });
      return {
        plots: [
          chart('可用囊泡比例', 'ms', 0, 500, { 可用: available }, [0, 1]),
          chart('释放与平滑响应', 'ms', 0, 500, { 释放率: released, 响应: response }),
        ],
        note:
          '可用比例最低降至 ' +
          num(Math.min(...available) * 100, 1) +
          '%。一个储池按剩余空位补充，突触后读数用 8 ms 平滑示意。',
      };
    },
  },
  'synapse-count': {
    knobs: [
      ['参与单元数', 10, 200, 10, 100],
      ['单元增益', 0.1, 3, 0.1, 1],
      ['潜伏期抖动', 0, 2, 0.1, 0.3, 'ms'],
    ],
    run: ([n, g, j], s) => {
      const rng = gaussian(s.seed),
        delays = range(n, () => 3 + j * rng());
      const out = grid(201, (x) => g * delays.reduce((a, t) => a + bell(x * 8, t, 0.45), 0));
      return {
        plots: [
          chart('各单元响应相加', 'ms', 0, 8, {
            群体: out,
            无抖动参考: grid(201, (x) => 100 * bell(x * 8, 3, 0.45)),
          }),
        ],
        note:
          '群体峰值 ' +
          num(Math.max(...out), 1) +
          '。抖动为零时，50 个增益为 2 的单元与 100 个增益为 1 的单元产生同样的和。',
      };
    },
  },
  place: {
    knobs: [
      ['距蜗顶的相对位置', 0, 100, 1, 55, '%'],
      ['示意电极数', 4, 24, 1, 12],
    ],
    run: ([pos, n]) => {
      const f = (x: number) => 165.4 * (10 ** (2.1 * x) - 0.88),
        i = Math.round((pos / 100) * (n - 1));
      return {
        plots: [
          chart('频位映射 · Hz', '从蜗顶到蜗底 / %', 0, 100, {
            连续映射: grid(301, f),
            最近电极: grid(301, (x) => f(Math.round(x * (n - 1)) / (n - 1))),
          }),
          chart('标记位置与电极位置', '相对位置 / %', 0, 100, {
            标记: grid(501, (x) => bell(x, pos / 100, 0.004)),
            电极: grid(501, (x) => 0.65 * bell(x, Math.round(x * (n - 1)) / (n - 1), 0.005)),
          }),
        ],
        note:
          '按 f = 165.4 × (10^(2.1x) − 0.88) 计算，标记为 ' +
          num(f(pos / 100), 0) +
          ' Hz，最近 E' +
          (i + 1) +
          ' 为 ' +
          num(f(i / (n - 1)), 0) +
          ' Hz。等距电极仅演示离散采样。',
      };
    },
  },
};
