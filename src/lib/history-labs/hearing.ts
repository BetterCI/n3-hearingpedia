import { lab, plot, r, c, range, gauss, mean, corr, rad, freq, tau, random } from './core.ts';

export function geometry(angle: number, d: number) {
  const x = d * Math.sin(rad(angle)),
    y = d * Math.cos(rad(angle));
  const left = Math.hypot(x + 0.09, y),
    right = Math.hypot(x - 0.09, y);
  return { left, right, ild: 20 * Math.log10(left / right), itd: (1e6 * (left - right)) / 343 };
}
export function transition(words: number, jumble: number) {
  const rng = random(36),
    s: number[] = [];
  for (let i = 0; i < words; i++) {
    const root = 3 * Math.floor(4 * rng());
    s.push(root, root + 1, root + 2);
  }
  for (let i = 0; i < s.length; i++)
    if (rng() < jumble / 100) {
      const j = Math.floor(rng() * s.length);
      [s[i], s[j]] = [s[j], s[i]];
    }
  const counts = range(12, () => range(12, () => 0));
  for (let i = 1; i < s.length; i++) counts[s[i - 1]][s[i]]++;
  const prob = counts.map((row) => row.map((v) => v / Math.max(1, 12 * mean(row))));
  return { s, prob };
}
export const hearing = [
  lab(
    'dev-kuhl-1992',
    [
      c('语言环境|Language background', ['甲组|Group A', '乙组|Group B']),
      r('元音位置|Vowel position', -10, 10, 1, -4, -4),
      r('相邻间隔|Step size', 1, 4, 1, 2, 2),
    ],
    '在两个假设的语音环境中移动同一对元音。相同物理间距一定对应相同知觉距离吗？|Move one vowel pair across two language environments. Must equal physical steps have equal perceptual distances?',
    '原文比较美、瑞两组婴儿。这里假设两组熟悉位置分别为 −4 与 +4，附近间距按高斯权重压缩。甲乙不指定国别，距离不等于婴儿回答率。|The study compared US and Swedish infants. Here distances contract near hypothetical familiar positions −4 and +4. Neither group is assigned a nationality. Distances are not infant response rates.',
    ['元音位置|Vowel position', -10, 1, '示意距离|Model distance'],
    ([g, p, d]) => {
      const y = range(21, (i) => d * (1 - 0.65 * gauss((i - 10 - (g ? 4 : -4)) / 2.5)));
      return plot(
        y,
        [
          ['物理间隔|Physical step', d],
          ['模型间隔|Model step', y[p + 10]],
          ['收缩|Compression', 100 * (1 - y[p + 10] / d), '%'],
        ],
        p + 10,
      );
    },
  ),
  lab(
    'wightman-spatial-1992',
    [
      r('时差指向|Timing direction', -75, 75, 5, -45, -45, '°'),
      r('其他线索指向|Other direction', -75, 75, 5, 45, 45, '°'),
      r('保留低频|Low frequencies retained', 0, 100, 5, 100, 0, '%'),
    ],
    '让时间与强度线索指向相反方向，再去掉低频。读出综合方向。|Set timing and intensity cues in opposition. Remove low frequencies and inspect the combined direction.',
    '假设时间权重从 0.15 线性变化到 0.85，另一项合并强度与耳廓线索。加权角度是课堂假说。未使用个体头相关传递函数。|Timing weight runs linearly from 0.15 to 0.85. Level and pinna information share the remainder. The angular average is illustrative, without individual head-related filters.',
    ['保留低频 (%)|Low frequencies retained (%)', 0, 1, '综合方向 (°)|Combined direction (°)'],
    ([a, b, p]) => {
      const y = range(101, (i) => b + (a - b) * (0.15 + 0.007 * i));
      return plot(
        y,
        [
          ['时差权重|Timing weight', 15 + 0.7 * p, '%'],
          ['方向|Direction', y[p], '°'],
        ],
        p,
      );
    },
  ),
  lab(
    'keefe-infants-1993',
    [
      c('假设负载|Model load', ['成人型|Adult-like', '婴儿型|Infant-like']),
      r('频率|Frequency', 200, 5000, 100, 1000, 1000, 'Hz'),
      r('顺性倍率|Compliance scale', 0.5, 2, 0.1, 1, 1),
    ],
    '在同一频率比较两种负载。改变顺性，跟踪反射功率与传入功率。|Compare two loads at one frequency. Vary compliance and follow reflected and accepted power.',
    '令特性阻抗为 1，负载 Z=R+jX，X=0.4f−1/(fC)，f 用 kHz。两组 (R,C) 取 (1,1) 与 (2,0.45)。反射功率为 (Z−1)/(Z+1) 的模平方。省略耳道壁运动。|Set characteristic impedance to 1. Z=R+jX with X=0.4f−1/(fC), f in kHz. Assume (R,C) of (1,1) and (2,0.45). Reflectance is squared modulus of (Z−1)/(Z+1). Wall motion omitted.',
    [freq, 200, 50, '功率反射 (%)|Power reflected (%)'],
    ([g, f, c]) => {
      const R = g ? 2 : 1,
        C = c * (g ? 0.45 : 1);
      const y = range(97, (i) => {
        const x = 0.2 + i * 0.05,
          v = 0.4 * x - 1 / (x * C);
        return (100 * ((R - 1) ** 2 + v * v)) / ((R + 1) ** 2 + v * v);
      });
      const k = (f - 200) / 50;
      return plot(
        y,
        [
          ['反射|Reflected', y[k], '%'],
          ['传入|Accepted', 100 - y[k], '%'],
          ['相对顺性|Compliance', C],
        ],
        k,
      );
    },
  ),
  lab(
    'temporal-resolution-speech',
    [
      r('通道数|Channels', 1, 12, 1, 1, 3),
      r('包络低通|Envelope cutoff', 10, 300, 10, 100, 100, 'Hz'),
      r('分析位置|Probe frequency', 200, 5900, 100, 1000, 1000, 'Hz'),
    ],
    '从一个频带逐步增加到三个以上。找出探针所在带，再比较试听中还保留了什么。|Move from one band to three or more. Find the probe band and compare what survives in the audio.',
    '把 200–6000 Hz 按对数等分。图示探针落入的频带对 50 Hz 起伏的两级低通增益。试听逐带整流取包络并调制带通噪声。探针只用于读图。|Divide 200–6000 Hz geometrically. Show two-stage gain for 50 Hz modulation in the probed band. Audio rectifies each band, smooths and modulates filtered noise. The probe only selects a band for inspection.',
    [freq, 200, 20, '通道包络增益|Band envelope gain', 'step'],
    ([n, hz, f]) => {
      const k = Math.floor((n * Math.log(f / 200)) / Math.log(30));
      const lo = 200 * 30 ** (k / n),
        hi = 200 * 30 ** ((k + 1) / n);
      const a = Math.exp((-tau * hz) / 16000),
        g = (1 - a) ** 2 / (1 + a * a - 2 * a * Math.cos((tau * 50) / 16000));
      return plot(
        range(291, (i) => (200 + i * 20 >= lo && 200 + i * 20 < hi ? g : 0)),
        [
          ['下界|Lower edge', lo, 'Hz'],
          ['上界|Upper edge', hi, 'Hz'],
          ['包络增益|Envelope gain', g],
        ],
        (f - 200) / 20,
      );
    },
    'speech',
  ),
  lab(
    'formant-hillenbrand',
    [
      c(
        '分类信息|Classifier input',
        ['稳态|Steady state', '加入时长|Add duration', '再加轨迹|Add movement'],
        0,
        2,
      ),
      r('时长|Duration', 80, 320, 10, 210, 210, 'ms'),
      r('第二共振峰位移|F2 change', -400, 400, 20, 180, 180, 'Hz'),
    ],
    '固定稳态频谱，让分类器逐步获得时长和共振峰轨迹。两个候选的排序怎样变化？|Keep the steady spectrum fixed. Give a classifier duration and formant movement in stages. How do the two candidates rank?',
    '两个假想元音的标准时长为 120 与 240 ms，位移为 −200 与 200 Hz。把稳态代价 0.2、0.4 与归一化平方差相加，再取负指数衡量匹配。|Two imaginary vowels last 120 and 240 ms with shifts −200 and 200 Hz. Add normalised squared differences to static costs 0.2 and 0.4. Exponentiate negative costs to score the match.',
    ['候选元音|Candidate', 1, 1, '匹配度|Match', 'bar', ['α', 'β']],
    ([m, d, v]) => {
      const y = range(2, (i) =>
        Math.exp(
          -0.2 * (1 + i) -
            (m ? ((d - 120 - 120 * i) / 120) ** 2 : 0) -
            (m === 2 ? ((v + 200 - 400 * i) / 400) ** 2 : 0),
        ),
      );
      return plot(y, [
        ['α 匹配|α score', y[0]],
        ['β 匹配|β score', y[1]],
        ['β − α|β − α', y[1] - y[0]],
      ]);
    },
  ),
  lab(
    'speech-saffran-1996',
    [
      r('三音节词数|Trisyllable count', 24, 144, 12, 72, 72),
      r('乱序比例|Swap rate', 0, 100, 5, 0, 50, '%'),
      r('前一音节|Previous syllable', 1, 12, 1, 1, 1),
    ],
    '第 1、2、3 号组成一词，依此类推。选中词尾，观察下一个音节的概率，再打乱语流。|Syllables 1–3 form one word, 4–6 another and so on. Select a final syllable, then scramble the stream.',
    '以固定种子连接四种假词，按所选概率随机交换音节。条件概率等于相邻对计数除以前项总数。图中没有输入词界，词内统计用原有编号对照。|Concatenate four invented words with a fixed seed and randomly swap syllables. Divide adjacent-pair counts by preceding counts. Boundaries are withheld from prediction, with original numbering used for evaluation.',
    ['下一音节|Next syllable', 1, 1, '转移概率|Transition probability', 'bar'],
    ([w, d, k]) => {
      const { prob } = transition(w, d),
        row = prob[k - 1];
      return plot(row, [
        ['最可能后续的概率|Largest transition', Math.max(...row)],
        [
          '词内预期转移均值|Mean within-word link',
          mean(prob.flatMap((r, i) => (i % 3 === 2 ? [] : [r[i + 1]]))),
        ],
        ['语流长度|Syllables', w * 3],
      ]);
    },
  ),
  lab(
    'comp-robert-1996',
    [
      r('声源方向|Azimuth', -90, 90, 5, 60, 60, '°'),
      r('差动模式增益|Differential gain', 1, 20, 1, 1, 10),
      r('纯音频率|Tone frequency', 1000, 6000, 250, 5000, 5000, 'Hz'),
    ],
    '保持双耳间距不变，放大两侧振动之差。声源在正中时还会出现差动吗？|Hold ear spacing fixed and amplify the difference. Is there a differential response at the midline?',
    '采用论文约 520 µm 间距与假设声速 343 m/s。两侧正弦输入相减，再乘差动增益，模拟机械桥的作用。没有拟合实际鼓膜传递函数。|Use the reported spacing of about 520 µm and assumed 343 m/s. Subtract the sinusoidal inputs and amplify that mode to illustrate coupling. No measured membrane transfer function is fitted.',
    ['时间 (µs)|Time (µs)', 0, 2, '两侧振动差|Motion difference'],
    ([a, g, f]) => {
      const d = (520 * Math.sin(rad(a))) / 343,
        u = 2 * g * Math.sin(Math.PI * f * d * 1e-6);
      return plot(
        range(251, (i) => u * Math.cos(tau * f * i * 2e-6)),
        [
          ['声学时差|Acoustic delay', d, 'µs'],
          ['差动峰幅|Peak difference', Math.abs(u)],
        ],
      );
    },
  ),
  lab(
    'binaural-hearing-training',
    [
      c('佩戴状态|Condition', ['原耳廓|Original', '耳模|Mould', '取下|Removed'], 1, 1),
      r('适应程度|Adaptation', 0, 100, 5, 0, 90, '%'),
      r('目标仰角|True elevation', -60, 60, 5, 40, 40, '°'),
    ],
    '戴上耳模，逐步增加适应程度，然后取下。旧映射是否还可用？|Fit a mould, increase adaptation and remove it. Is the old map still available?',
    '耳模把高度线索压缩至四分之一并偏移 −8°。按适应比例混合新旧估计，取下时调用保留的原映射。训练进度不代表实际天数。|A mould quarters the elevation cue and offsets it by −8°. Blend estimates by adaptation and recall the original map on removal. Progress is not measured in days.',
    ['目标仰角 (°)|True elevation (°)', -60, 1, '估计仰角 (°)|Estimated elevation (°)'],
    ([m, p, t]) => {
      const y = range(121, (i) => {
        const a = i - 60;
        return m === 1 ? (a * 0.25 - 8) * (1 - p / 100) + (a * p) / 100 : a;
      });
      return plot(
        y,
        [
          ['估计|Estimate', y[t + 60], '°'],
          ['带符号误差|Signed error', y[t + 60] - t, '°'],
        ],
        t + 60,
      );
    },
  ),
  lab(
    'brungart-near-1999',
    [
      r('声源到头中心|Distance to centre', 0.15, 2, 0.05, 1.5, 0.25, 'm'),
      r('右侧为正|Azimuth, right positive', -90, 90, 5, 70, 70, '°'),
    ],
    '在同一方位移动点声源。比较靠近与远离时的双耳级差，再移到正前方。|Move a point source at fixed azimuth. Compare interaural levels near and far, then centre it.',
    '设两接收点相距 18 cm，以几何距离的倒数计算声压，20 log₁₀(左距/右距) 得右减左级差。声速假设为 343 m/s，省略头部衍射。试听用两路增益和时延。|Receivers are 18 cm apart. Inverse-distance pressure gives right minus left level as 20 log₁₀(left/right distance). Use 343 m/s and omit diffraction. Audio uses delays and gains.',
    ['距头中心 (m)|Distance (m)', 0.15, 0.01, '右减左 (dB)|Right minus left (dB)'],
    ([d, a]) => {
      const m = geometry(a, d);
      return plot(
        range(186, (i) => geometry(a, 0.15 + i * 0.01).ild),
        [
          ['级差|Level difference', m.ild, 'dB'],
          ['左减右到达时间|Left minus right', m.itd, 'µs'],
        ],
        Math.round((d - 0.15) * 100),
      );
    },
    'tone',
  ),
  lab(
    'aas-wightman-1999',
    [
      c('声源候选|Candidate', ['前方|Front', '后方|Rear']),
      r('头部右转|Head turn', -45, 45, 5, 25, 25, '°'),
      r('声源顺时针转动|Source rotation', -45, 45, 5, 0, 0, '°'),
    ],
    '先将两种转动都调为零，比较前后。再单独转头，或向反方向移动声源。|Set both rotations to zero. Compare front and rear, then turn the head or move the source the other way.',
    '设远场平面波、双耳间距 18 cm、声速 343 m/s。用相对角度正弦计算左减右到达时间。进程按角度等分，不预测定位正确率。|Assume plane waves, 18 cm spacing and 343 m/s. Sine of relative angle gives left minus right arrival time scaled by spacing over speed. Steps divide the rotation equally. Accuracy is not predicted.',
    ['转动进程 (%)|Rotation (%)', 0, 1, '双耳时差 (µs)|Delay (µs)'],
    ([back, h, s]) => {
      const y = range(101, (i) => (0.18e6 / 343) * Math.sin(rad(180 * back + ((s - h) * i) / 100)));
      return plot(y, [
        ['终点时差|Final delay', y[100], 'µs'],
        ['前后差距|Front–rear contrast', 2 * Math.abs(y[100]), 'µs'],
      ]);
    },
  ),
  lab(
    'freyman-1999',
    [
      c('干扰声|Interferer', ['语音谱噪声|Speech-shaped noise', '另一说话人|Second talker'], 0, 1),
      c('布置|Arrangement', ['同向|Together', '物理分离|Separate', '先后到达|Lead–lag'], 2, 2),
      r('感知分离程度|Perceived separation', 0, 100, 5, 80, 80, '%'),
    ],
    '固定先后到达的布置，改变干扰类型。把物理声场帮助与知觉分离的假说拆开。|Keep the lead–lag setup and switch masker. Separate physical release from a hypothesis about perceptual segregation.',
    '借用摘要中噪声条件的优势，分离约 8 dB，先后到达约 1 dB。对干扰语音另加 0 至 6 dB 的假设项。此加法示意不能读成论文中的语音成绩。|For noise, use reported advantages of about 8 dB separate and 1 dB lead–lag. For speech add a hypothetical 0–6 dB term. This sum does not reproduce speech scores.',
    ['感知分离 (%)|Perceived separation (%)', 0, 1, '示意优势 (dB)|Model advantage (dB)'],
    ([m, k, p]) => {
      const physical = [0, 8, 1][k],
        extra = m * 6;
      return plot(
        range(101, (i) => physical + (extra * i) / 100),
        [
          ['物理项|Physical term', physical, 'dB'],
          ['假设分离项|Assumed term', (extra * p) / 100, 'dB'],
          ['合计|Total', physical + (extra * p) / 100, 'dB'],
        ],
        p,
      );
    },
  ),
  lab(
    'voss-responses-2000',
    [
      r('共享变化比例|Shared component', 0, 100, 5, 90, 10, '%'),
      r('标本编号|Specimen', 1, 18, 1, 6, 6),
      r('共同输入声压|Common pressure', 0.5, 2, 0.1, 1, 1, '×'),
    ],
    '按阻抗由低到高排列同一输入下的标本。减弱共享变化，检查知道阻抗还能预测多少速度差异。|Sort specimens by impedance at equal input. Reduce shared variation. How well does impedance predict velocity now?',
    '18 个虚拟标本的阻抗取等间隔值。速度混合阻抗倒数与独立扰动，再乘输入幅度。计算皮尔逊相关。仅说明两种读数可弱相关。|Give 18 virtual specimens equally spaced impedances. Mix reciprocal impedance with independent variation and scale by input pressure. Compute Pearson correlation to illustrate weak coupling.',
    ['相对阻抗|Relative impedance', 0.6, 0.05, '相对镫骨速度|Relative velocity', 'dot'],
    ([p, k, a]) => {
      const z = range(18, (i) => 0.6 + i * 0.05);
      const y = z.map((v, i) => a * (p / 100 / v + (1 - p / 100) * (1 + 0.35 * Math.cos((i + 1) * 2.7))));
      return plot(
        y,
        [
          ['相对阻抗|Impedance', z[k - 1]],
          ['相对速度|Velocity', y[k - 1]],
          ['相关 r|Pearson r', corr(z, y)],
        ],
        k - 1,
      );
    },
  ),
];
