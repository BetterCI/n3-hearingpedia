import {
  lab,
  plot,
  r,
  c,
  range,
  gauss,
  mean,
  corr,
  rad,
  time,
  freq,
  relative,
  tau,
  phase,
  peakIndex,
  log2,
} from './core.ts';

const taps = [0.5, 1, 2, 4, 8];
export function masked(i: number, limit: number) {
  const t = i / 20;
  return [0.25, ...taps.slice(0, limit)].reduce((s, f, j) => {
    const u = t - (5.5 + 2.1 / Math.sqrt(f));
    return s + (1 + 0.15 * j) * (gauss(u / 0.25) - 0.65 * gauss((u - 0.48) / 0.34));
  }, 0);
}
export const amGain = (rate: number) => 1 / Math.hypot(1, tau * rate * 0.0025);
export const fluctuations = (t: number) =>
  0.55 + 0.27 * Math.sin(tau * 10 * t) + 0.15 * Math.cos(tau * 17.5 * t);
export const dips = (t: number, depth: number) => 1 - (depth / 100) * (0.5 - 0.5 * Math.cos(tau * 4 * t));
export const responses = [
  lab(
    'core-upgrade-abr-don',
    [
      c('下截止点|Lower cutoff', ['0.5 kHz|0.5 kHz', '1 kHz|1 kHz', '2 kHz|2 kHz', '4 kHz|4 kHz'], 0, 2),
      c(
        '显示的记录|Trace',
        ['低截止条件|Lower cutoff', '高截止条件|Higher cutoff', '高减低|Higher minus lower'],
        2,
        2,
      ),
    ],
    '先看两种高通噪声下的合成记录，再相减。把频带移高后差波峰往哪里移动？|Inspect both masked responses, then subtract. Where does the peak move for a higher band?',
    '高通噪声抑制截止点以上的通道。各倍频程用正负脉冲对表示，中心延迟按 5.5+2.1/√f 毫秒设定，f 为下边缘的 kHz 数。线性叠加是假设。|Mask channels above each cutoff. Sum biphasic pulses delayed by 5.5+2.1/√f ms with lower edge f in kHz. Linearity and delays are assumptions.',
    [time, 0, 0.05, relative],
    ([k, m]) => {
      const y = range(241, (i) => [masked(i, k), masked(i, k + 1), masked(i, k + 1) - masked(i, k)][m]);
      return plot(y, [
        ['下截止|Lower edge', taps[k], 'kHz'],
        ['上截止|Upper edge', taps[k + 1], 'kHz'],
        ['差波峰时刻|Difference peak', 5.5 + 2.1 / Math.sqrt(taps[k]), 'ms'],
      ]);
    },
  ),
  lab(
    'temporal-resolution-viemeister',
    [
      r('调制速率|Modulation rate', 4, 256, 4, 16, 128, 'Hz'),
      r('时长|Duration', 100, 1500, 50, 500, 500, 'ms'),
      r('调制深度|Depth', 5, 100, 5, 50, 50, '%'),
    ],
    '固定深度，让噪声起伏得更快，再延长观察时间。读出包络的有效起伏。|Speed up the fluctuations at fixed depth, then lengthen the observation. Compare the surviving variation.',
    '借用原文模型的 2.5 ms 时间常数，仅取一阶低通，另用 1−exp(−周期数/3) 表示积累。画出一段滤波后包络，试听为滤波前噪声。|Use only a first-order low pass with the reported 2.5 ms time constant. Assume accumulation of 1−exp(−cycles/3). Plot the filtered envelope and hear the unfiltered noise.',
    [time, 0, 0.5, '有效包络|Effective envelope'],
    ([f, t, d]) => {
      const depth = (d / 100) * amGain(f) * (1 - Math.exp((-t * f) / 3000));
      return plot(
        range(201, (i) => 1 + depth * Math.sin((tau * i * f) / 2000)),
        [
          ['周期数|Cycles', (t * f) / 1000],
          ['低通增益|Filter gain', amGain(f)],
          ['有效深度|Effective depth', 100 * depth, '%'],
        ],
      );
    },
    'tone',
  ),
  lab(
    'kiang-johnson-1980',
    [
      r('每秒事件数|Events per second', 10, 200, 10, 40, 120),
      r('相位集中比例|Phase concentration', 0, 100, 5, 60, 60, '%'),
      r('偏好相位|Preferred phase', 0, 345, 15, 90, 90, '°'),
    ],
    '只增加事件数，再只改变集中比例。总数与矢量强度总会一起升高吗？|Increase the count alone, then the concentration alone. Does vector strength have to follow rate?',
    '把每秒的期望事件分到 24 个相位箱。一部分位于偏好相位，其余均分。矢量强度为相位单位矢量加权平均的长度。|Distribute expected events over 24 phase bins. Put one fraction at the preferred phase and spread the remainder uniformly. Vector strength is the length of the weighted mean unit vector.',
    [phase, 0, 15, '期望事件数|Expected count', 'bar'],
    ([n, d, p]) => {
      const y = range(24, (i) => n * ((1 - d / 100) / 24 + (i * 15 === p ? d / 100 : 0)));
      const comp = (fn: (x: number) => number) => y.reduce((s, v, i) => s + v * fn(rad(i * 15)), 0) / n;
      return plot(
        y,
        [
          ['平均率|Mean rate', n, '/s'],
          ['矢量强度|Vector strength', Math.hypot(comp(Math.cos), comp(Math.sin))],
        ],
        p / 15,
      );
    },
  ),
  lab(
    'inner-hair-cell-liberman',
    [
      r('末梢编号|Terminal number', 1, 24, 1, 4, 20),
      r('形态重叠|Morphological overlap', 0, 100, 5, 30, 30, '%'),
      c(
        '对照指标|Compare',
        ['自发率|Spontaneous rate', '相对阈值|Relative threshold', '末梢粗细|Calibre'],
        0,
        0,
      ),
    ],
    '按位置排开末梢，逐一查看三种读数。增大重叠后，能从单个末梢推断群体关系吗？|Order terminals by position and inspect three measures. Increase overlap and reconsider what one terminal can predict.',
    '原文标记 56 根纤维。这里另造 24 个位置，取 0 到 1 的位置梯度，叠加三组不同的正弦扰动。顺序与单位均为假设，散点不对应原标本。|The study labelled 56 fibres. Use 24 fictional locations with a unit gradient plus three different sinusoidal perturbations. Ordering and units are illustrative. No point represents an actual specimen.',
    ['末梢位置序号|Position index', 1, 1, '标准化指标|Normalised index', 'dot'],
    ([k, d, m]) => {
      const series = [1, -1, 1].map((sign, j) =>
        range(
          24,
          (i) => 0.5 + sign * (i / 23 - 0.5) * 0.55 + 0.0022 * d * Math.sin((i + 1) * (2.1 + j * 1.1)),
        ),
      );
      return plot(
        series[m],
        [
          ['自发率指数|Rate index', series[0][k - 1]],
          ['阈值指数|Threshold index', series[1][k - 1]],
          ['粗细与率相关|Calibre–rate r', corr(series[2], series[0])],
        ],
        k - 1,
      );
    },
  ),
  lab(
    'kiang-speech-i',
    [
      r('第一共振峰|First formant', 300, 700, 200, 300, 300, 'Hz'),
      r('第二共振峰|Second formant', 1200, 2400, 600, 1800, 1800, 'Hz'),
      r('纤维特征频率|Characteristic frequency', 200, 3000, 100, 400, 1700, 'Hz'),
    ],
    '同一元音换一根纤维来观察，再改变两个共振峰的位置。哪个谐波占优？|Observe the same vowel with another fibre. Move either formant and find the strongest harmonic.',
    '以 100 Hz 为基频，三乘三组合生成九个示范元音。对两个高斯峰加权，在特征频率附近加强同步，显示周期直方图的合成谐波分量。|Nine example vowels use a 3 × 3 grid at 100 Hz fundamental. Weight two Gaussian peaks and enhance synchrony near the characteristic frequency. Bars give synthetic period-histogram harmonics.',
    [freq, 100, 100, '谐波权重|Harmonic weight', 'bar'],
    ([a, b, f]) => {
      const y = range(30, (i) => {
        const h = 100 * (i + 1);
        return (0.1 + gauss((h - a) / 140) + 0.9 * gauss((h - b) / 220)) * (0.2 + gauss((h - f) / 300));
      });
      return plot(
        y,
        [
          ['主分量|Dominant', 100 * (1 + peakIndex(y)), 'Hz'],
          ['F1 权重|F1 weight', y[a / 100 - 1]],
          ['F2 权重|F2 weight', y[b / 100 - 1]],
        ],
        peakIndex(y),
      );
    },
  ),
  lab(
    'hall-cmr-1984',
    [
      r('附加频带数|Flanking bands', 0, 4, 1, 2, 2),
      r('共同起伏比例|Shared modulation', 0, 100, 5, 0, 100, '%'),
      r('目标强度指数|Target index', 1, 20, 1, 8, 8),
    ],
    '用邻带估计中央带中的干扰。把独立起伏改成共同起伏，观察扣除后的残差。|Estimate the central masker from its neighbours. Compare subtraction under independent and shared fluctuations.',
    '保留论文的 1000 Hz、400 ms 条件。用可重复的多周期波代替随机包络，以邻带均值作预测，加入固定目标指数。残差起伏小表示目标较易分离。|Keep 1000 Hz and 400 ms from the paper. Repeatable periodic mixtures stand in for random envelopes. Subtract the flanking mean and add a constant target index. Small residual fluctuations favour separation.',
    [time, 0, 2, '包络残差|Envelope residual'],
    ([n, d, a]) => {
      const y = range(200, (i) => {
        const t = i / 500,
          x = fluctuations(t);
        const estimate = n
          ? mean(
              range(n, (j) => (x * d) / 100 + (1 - d / 100) * fluctuations(t * (1.3 + j * 0.25) + j + 0.13)),
            )
          : 0.55;
        return x - estimate + a / 100;
      });
      const sd = Math.sqrt(mean(y.map((v) => (v - mean(y)) ** 2)));
      return plot(y, [
        ['残差标准差|Residual SD', sd],
        ['目标指数|Target index', a / 100],
        ['相对分离度|Separation index', a / 100 / Math.hypot(sd, 0.05)],
      ]);
    },
  ),
  lab(
    'outer-hair-cell-ashmore',
    [
      r('电位变化|Voltage change', -50, 50, 5, -20, 20, 'mV'),
      r('阶跃宽度|Step width', 100, 800, 50, 400, 400, 'µs'),
      r('响应延迟|Latency', 120, 255, 5, 150, 150, 'µs'),
    ],
    '反转电位阶跃的方向，比较长度变化，再移动响应起点。|Reverse a voltage step and compare length changes. Shift the onset of motion.',
    '采用摘要的平均斜率大小 19.8 nm/mV 与潜伏期范围。去极化时缩短。用假设的 60 µs 指数平滑近似阶跃响应，仅模拟离体长度变化。|Use the reported mean sensitivity magnitude of 19.8 nm/mV and latency range. Depolarisation shortens the cell. A 60 µs exponential smooths the step for this isolated-cell illustration.',
    ['时间 (µs)|Time (µs)', 0, 5, '长度变化 (nm)|Length change (nm)'],
    ([v, w, d]) => {
      const step = (t: number) => 1 - Math.exp(-Math.max(0, t - d) / 60);
      const y = range(281, (i) => -19.8 * v * (step(i * 5) - step(i * 5 - w)));
      return plot(
        y,
        [
          ['稳态外推|Steady extrapolation', -19.8 * v, 'nm'],
          ['阶跃末端|End of response step', y[(d + w) / 5], 'nm'],
        ],
        (d + w) / 5,
      );
    },
  ),
  lab(
    'yost-dye-1988',
    [
      r('右减左声级差|Right minus left', -18, 18, 1, 0, 12, 'dB'),
      r('频率|Frequency', 200, 5000, 100, 1000, 1000, 'Hz'),
      r('比较增量|Comparison increment', 0, 5, 0.5, 1, 1, 'dB'),
    ],
    '先在正中比较一对音，再把同样的级差增量移到一边。|Compare a tone pair near the centre, then move the same increment to one side.',
    '偏离正中按平方增加假设差别阈，并在 1 kHz 附近略微抬高。以增量除以该阈得到比较指数。试听只改变两耳增益。|Assume a quadratic penalty off centre and a small bump near 1 kHz. Divide the increment by that illustrative threshold. Playback changes only interaural gain.',
    ['标准级差 (dB)|Standard ILD (dB)', -18, 1, '比较指数|Comparison index'],
    ([d, f, s]) => {
      const threshold = (x: number) => 0.8 + 0.15 * gauss(log2(f / 1000) / 0.36) + 0.006 * x * x;
      return plot(
        range(37, (i) => s / threshold(i - 18)),
        [
          ['假设差别阈|Assumed JND', threshold(d), 'dB'],
          ['比较级差|Comparison ILD', d + s, 'dB'],
          ['比较指数|Index', s / threshold(d)],
        ],
        d + 18,
      );
    },
    'tone',
  ),
  lab(
    'comp-ryals-1988',
    [
      r('观察轮次|Observation round', 0, 12, 1, 1, 10),
      r('初始缺额|Initial deficit', 10, 70, 5, 40, 40, '%'),
      r('每轮填补缺额|Fraction regained per round', 5, 50, 5, 25, 25, '%'),
    ],
    '把起点设为损失后的第一次计数。逐轮比较还差多少，能推断听觉恢复了吗？|Start with the first count after loss. Track the shortfall. What does it tell you about function?',
    '设初始基准为 100，每轮填补剩余缺额的固定比例。论文报告计数恢复至原值的 5% 以内，模型轮次没有换算成天数。|Set baseline to 100 and replace a fixed fraction of the shortfall per round. The reported count returned within 5% of the initial value. Rounds do not represent days.',
    ['轮次|Round', 0, 1, '基准占比 (%)|Baseline (%)', 'bar'],
    ([k, d, p]) => {
      const y = range(13, (i) => 100 - d * (1 - p / 100) ** i);
      return plot(
        y,
        [
          ['本轮计数指数|Count index', y[k]],
          ['与基准之差|Shortfall', 100 - y[k], '%'],
          ['累计回升|Regained', y[k] - y[0]],
        ],
        k,
      );
    },
  ),
  lab(
    'comp-carr-1990',
    [
      r('输入时差|Input delay', -150, 150, 10, -60, 60, 'µs'),
      r('频率|Frequency', 4000, 7500, 100, 5000, 5000, 'Hz'),
    ],
    '改变输入时差，沿深度寻找零延迟会合点。频率升高时是否出现其他相位峰？|Vary input delay and locate zero mismatch across depth. Does higher frequency add other phase peaks?',
    '依摘要取 700 µm 深度和 160 µs 传导时间变化。教学模型让两路延迟反向线性变化，时差从 −160 到 +160 µs。按相位余弦计算重合指数。|Use the reported 700 µm depth and 160 µs conduction-time change. Assume opposite linear gradients giving −160 to +160 µs differential delay. A cosine scores phase coincidence.',
    ['深度 (µm)|Depth (µm)', 0, 5, '重合指数|Coincidence'],
    ([d, f]) => {
      const z = ((d + 160) * 700) / 320;
      return plot(
        range(141, (i) => 0.5 + 0.5 * Math.cos(tau * f * 1e-6 * ((i * 320) / 140 - 160 - d))),
        [
          ['零差深度|Zero mismatch', z, 'µm'],
          ['周期|Period', 1e6 / f, 'µs'],
        ],
        Math.round(z / 5),
      );
    },
  ),
  lab(
    'festen-1990',
    [
      r('背景起伏深度|Masker depth', 0, 100, 5, 0, 90, '%'),
      r('时间平滑窗口|Smoothing window', 5, 245, 10, 25, 25, 'ms'),
      r('语音相对幅度|Relative speech', 10, 90, 5, 40, 40, '%'),
    ],
    '让背景出现波谷，再加长平滑窗口。语音高过背景的时间占比如何改变？|Make dips in the masker, then widen the smoothing window. How much time does the voice stand above it?',
    '用 4 Hz 周期包络做滑动平均。以恒定语音幅度减去平滑后的背景。正值为可利用窗口的示意。平滑窗口只影响图中分析，试听保留原起伏。未按人群模拟。|Average a periodic 4 Hz masker in a moving window. Plot constant speech amplitude minus smoothed noise. Positive margins suggest glimpses. Smoothing affects only the analysis, leaving audio dips intact. No listener groups are modelled.',
    [time, 0, 2, '语音余量|Speech margin'],
    ([d, w, a]) => {
      const y = range(250, (i) => a / 100 - mean(range(w, (j) => dips((2 * i + j - (w - 1) / 2) / 1000, d))));
      return plot(y, [
        ['正余量占比|Positive margin', y.filter((v) => v > 0).length * 0.4, '%'],
        ['最大余量|Best margin', Math.max(...y)],
      ]);
    },
    'speech',
  ),
  lab(
    'comp-knudsen-1991',
    [
      r('棱镜偏移|Prism shift', -20, 20, 2, 16, 16, '°'),
      r('局部适应比例|Local adaptation', 0, 100, 5, 0, 80, '%'),
      r('训练区中心|Training centre', -40, 40, 5, 0, 0, '°'),
    ],
    '移动训练区域，比较区域内部和远端的地图偏移。|Move the trained region. Compare the shift near its centre with distant locations.',
    '给视觉偏移乘以局部高斯权重和适应比例，假设宽度 15°。用位置依赖的调谐变化示意局部校准。|Multiply visual displacement by a local Gaussian of assumed width 15° and adaptation fraction. Position-dependent tuning illustrates local calibration.',
    ['初始方位 (°)|Initial direction (°)', -60, 1, '听觉调谐偏移 (°)|Auditory shift (°)'],
    ([p, d, z]) => {
      const y = range(121, (i) => ((p * d) / 100) * gauss((i - 60 - z) / 15));
      return plot(
        y,
        [
          ['中心偏移|Local shift', (p * d) / 100, '°'],
          ['正前方偏移|Frontal shift', y[60], '°'],
          ['中心残差|Local error', p * (1 - d / 100), '°'],
        ],
        60 + z,
      );
    },
  ),
];
