import {
  lab,
  plot,
  r,
  c,
  range,
  gauss,
  saturate,
  mean,
  rad,
  time,
  freq,
  relative,
  log2,
  type Local,
} from './core.ts';

const phones = ['p', 't', 'k', 'f', 'θ', 's', 'ʃ', 'b', 'd', 'ɡ', 'v', 'ð', 'z', 'ʒ', 'm', 'n'];
const places = [0, 2, 4, 0, 1, 2, 3, 0, 2, 4, 0, 1, 2, 3, 0, 2];
const polarity: Local[] = ['同相|In phase', '反相|Inverted'];
export const toneWeights = (step: number) =>
  range(6, (i) => {
    const f = 110 * 2 ** (i + (step % 12) / 12);
    return [f, gauss(log2(f / 700) / 1.25)];
  });
export const cut = (ms: number, rate: number, duty: number) => (ms * rate) % 1000 < 10 * duty;
export const perception = [
  lab(
    'redundancy-miller-1950',
    [
      r('开关速率|Gate rate', 1, 25, 1, 2, 12, 'Hz'),
      r('无干扰占比|Clear fraction', 10, 90, 5, 50, 50, '%'),
      c(
        '中断方式|Interruption',
        ['静音切断|Silent gaps', '连续语音加断续噪声|Gated masker', '语音噪声交替|Alternating'],
        0,
        0,
      ),
    ],
    '保持无干扰比例不变，比较长缺口与密集短缺口。|Hold the clear fraction constant. Compare long gaps with many short ones.',
    '矩形门每秒重复所选次数。图中 +1 表示清晰语音，0 为静音，−1 为纯噪声，−0.5 为叠加噪声。仅计算时间，不给出识别率。|One rectangular gate per cycle. +1 means clear speech, 0 silence, −1 noise alone, −0.5 a masked voice. Durations do not give recognition scores.',
    [time, 0, 2, '信号状态|Gate state', 'step'],
    ([f, d, m]) =>
      plot(
        range(251, (i) => (cut(i * 2, f, d) ? 1 : [0, -0.5, -1][m])),
        [
          ['每段清晰语音|Clear interval', (10 * d) / f, 'ms'],
          ['每次干扰|Interruption', (10 * (100 - d)) / f, 'ms'],
          ['语音保留|Voice present', m === 1 ? 100 : d, '%'],
        ],
      ),
    'speech',
  ),
  lab(
    'jeffress-masking-1952',
    [
      c('噪声极性|Noise polarity', polarity, 0, 0),
      r('右耳目标相位|Right target phase', 0, 180, 15, 0, 180, '°'),
      r('目标与噪声比|Signal to noise', -24, 0, 2, -12, -12, 'dB'),
    ],
    '让两耳噪声相同，只反转一侧的纯音，再把噪声也反转。|Invert the tone in one ear. What survives if you also invert the noise?',
    '取原文 500 Hz 目标。噪声同相时算左减右，反相时算左加右，再除以二。图为理想抵消后留下的纯音，以噪声有效值为单位。没有估计人的掩蔽阈。|500 Hz follows the paper. Take half the difference for identical noise or half the sum for inverted noise. Residual tone in units of noise RMS, with ideal cancellation. No human threshold is fitted.',
    [time, 0, 0.025, '抵消后幅度|Residual amplitude'],
    ([n, p, d]) => {
      const amp = Math.SQRT2 * 10 ** (d / 20),
        s = n ? 1 : -1;
      const y = range(
        161,
        (i) => (amp * (Math.sin((Math.PI * i) / 40) + s * Math.sin((Math.PI * i) / 40 + rad(p)))) / 2,
      );
      return plot(y, [
        ['剩余目标|Tone retained', 100 * Math.abs(n ? Math.cos(rad(p / 2)) : Math.sin(rad(p / 2))), '%'],
        ['目标有效值|Residual RMS', Math.sqrt(mean(y.slice(0, -1).map((v) => v * v)))],
      ]);
    },
    'tone',
  ),
  lab(
    'miller-1955',
    [
      c(
        '发出的辅音|Spoken consonant',
        phones.map((p) => ('/' + p + '/|/' + p + '/') as Local),
        0,
        0,
      ),
      c('通道|Channel', ['宽带|Wide band', '低通|Low pass', '高通|High pass'], 0, 1),
      r('线索模糊度|Cue blur', 1, 8, 1, 3, 3),
    ],
    '选一个发音，观察 16 个回答的权重向哪些相似音分散。|Pick a consonant. Which of the sixteen responses share its cues?',
    '教学混淆矩阵的一行。对清浊、方式、部位差异分别罚分，低通削弱部位线索，高通削弱清浊与方式。按 exp(−距离/模糊度) 归一化。权重为假设。|One synthetic confusion row. Penalise differences in voicing, manner and place. Low pass weakens place, high pass weakens voicing and manner. Normalise exp(−distance/blur) with assumed weights.',
    ['回答|Response', 1, 1, '权重 (%)|Weight (%)', 'bar', phones],
    ([p, k, s]) => {
      const manner = (i: number) => (i >= 14 ? 2 : i % 7 >= 3 ? 1 : 0);
      const w = range(16, (i) =>
        Math.exp(
          -(
            (i >= 7 !== p >= 7 ? [10, 10, 1][k] : 0) +
            (manner(i) !== manner(p) ? [8, 7, 2][k] : 0) +
            Math.abs(places[i] - places[p]) * [6, 1, 3][k]
          ) / s,
        ),
      );
      const y = w.map((v) => v / mean(w) / 0.16);
      return plot(
        y,
        [
          ['同音权重|Match weight', y[p], '%'],
          ['不确定性|Entropy', -y.reduce((a, v) => a + (v / 100) * log2(v / 100), 0), 'bit'],
        ],
        p,
      );
    },
  ),
  lab(
    'zwicker-band1957',
    [
      r('噪声带宽|Noise bandwidth', 40, 800, 20, 80, 600, 'Hz'),
      r('假设临界带宽|Assumed critical width', 80, 240, 20, 160, 160, 'Hz'),
    ],
    '把相同总功率分给更多听觉通道，找出响度指数开始改变的位置。|Split fixed power across more channels. Where does the loudness index turn upward?',
    '把总能量 1 等分给 N=max(1,带宽/临界带宽) 个等效通道。各通道按能量的 0.3 次幂相加。试听用 1 kHz 附近的等有效值噪声。|Divide unit energy among N=max(1, bandwidth/critical width) effective channels. Sum the 0.3 powers. Audio uses equal-RMS noise around 1 kHz.',
    ['噪声带宽 (Hz)|Noise width (Hz)', 0, 10, '相对响度指数|Loudness index'],
    ([b, w]) => {
      const n = Math.max(1, b / w),
        y = range(81, (i) => Math.max(1, (i * 10) / w) ** 0.7);
      return plot(
        y,
        [
          ['通道数|Channels', n],
          ['每通道能量|Energy per channel', 100 / n, '%'],
          ['响度指数|Index', n ** 0.7],
        ],
        b / 10,
      );
    },
    'tone',
  ),
  lab(
    'ai-shepard',
    [r('起始音级|Starting step', 0, 11, 1, 0, 0), r('相隔半音数|Step interval', 0, 12, 1, 0, 1)],
    '比较相隔 1、6、12 个半音的两组分量。回到原处时还听得出升降吗？|Compare one, six and twelve semitones. Which way does the pair move when the spectrum returns?',
    '合成两次短音，在 700 Hz 周围以固定对数高斯包络加权六个八度分量。图示第二音，以 110 Hz 为零点。圆周短距只表示接近程度。|Two short tones. Six octave-spaced components sit under a fixed log-Gaussian envelope around 700 Hz. The second spectrum starts counting at 110 Hz. Circular distance only measures proximity.',
    ['半音位置|Semitone position', 0, 1, '分量幅度|Component amplitude', 'bar'],
    ([a, b]) => {
      const y = range(72, () => 0);
      toneWeights(a + b).forEach(([f, g]) => (y[Math.round(12 * log2(f / 110))] = g));
      return plot(y, [
        ['第二音级|Second step', (a + b) % 12],
        ['圆周短距|Shortest arc', Math.min(b, 12 - b)],
        ['最强分量|Strongest', 110 * 2 ** (y.indexOf(Math.max(...y)) / 12), 'Hz'],
      ]);
    },
    'tone',
  ),
  lab(
    'zwicker-after1964',
    [
      r('凹口中心|Notch centre', 500, 4000, 50, 1000, 2000, 'Hz'),
      r('凹口宽度|Notch width', 0, 1, 0.1, 0.5, 0.5, 'oct'),
      r('停声后|After offset', 0, 3, 0.1, 0, 1, 's'),
    ],
    '先移动凹口，再推进停声后的时钟，看假设的后效如何衰减。|Move the spectral notch, then advance time after offset. Watch the proposed aftereffect fade.',
    '半个八度来自摘要。以对数频率为轴构造凹口内的钟形后效，按 exp(−秒数) 衰减。只播放带凹口的噪声，不在结尾添加纯音。|The abstract describes a half-octave gap. A bell in log frequency inside it decays as exp(−seconds). Playback contains only notched noise, never an added aftertone.',
    [freq, 0, 25, '假设后效|Illustrative trace'],
    ([f, b, t]) => {
      const y = range(241, (i) =>
        b && i && Math.abs(log2((i * 25) / f)) < b / 2
          ? Math.exp(-t) * gauss((5 * log2((i * 25) / f)) / b)
          : 0,
      );
      return plot(
        y,
        [
          ['下边缘|Lower edge', f * 2 ** (-b / 2), 'Hz'],
          ['上边缘|Upper edge', f * 2 ** (b / 2), 'Hz'],
          ['后效峰值|Trace peak', Math.max(...y)],
        ],
        f / 25,
      );
    },
    'tone',
  ),
  lab(
    'ai-warren',
    [
      c('替换材料|Replacement', ['静音|Silence', '噪声|Noise', '短音|Tone']),
      r('缺口长度|Gap length', 20, 240, 10, 120, 120, 'ms'),
      r('缺口中心|Gap centre', 200, 700, 10, 400, 400, 'ms'),
    ],
    '用不同声音填同一段缺口，再听原词。被删除的声音有没有回来？|Fill the same missing interval in two ways, then hear the intact word. Does the deleted signal return?',
    '替换普通话词的一段，图中 +1 为保留，0 为静音，−1 为噪声，−0.5 为 800 Hz 短音。噪声代替咳嗽。听感由你判断。|Replace part of a Mandarin word. +1 retained, 0 silence, −1 noise, −0.5 an 800 Hz tone. Noise stands in for the cough. Judge continuity yourself.',
    [time, 0, 5, '材料编码|Source code', 'step'],
    ([m, w, p]) =>
      plot(
        range(193, (i) => (i * 5 >= p - w / 2 && i * 5 < p + w / 2 ? [0, -1, -0.5][m] : 1)),
        [
          ['替换起点|Gap start', p - w / 2, 'ms'],
          ['删除比例|Deleted', w / 9.6, '%'],
          ['静音时长|Silence', m ? 0 : w, 'ms'],
        ],
      ),
    'speech',
  ),
  lab(
    'dev-eimas-1971',
    [r('起始起声时间|Initial VOT', 0, 60, 5, 0, 20, 'ms'), r('改变量|VOT change', 0, 30, 5, 20, 20, 'ms')],
    '把相同的起声时间差放在边界两侧或同一侧。第七次换音。|Move the same voice-onset interval across or within a boundary. The sound changes on trial seven.',
    '以 30 ms 为假设边界，逻辑函数之差控制习惯化后的恢复量。重复时指数下降。没有拟合婴儿吸吮记录。|A logistic contrast about an assumed 30 ms boundary controls recovery after habituation. Repetition gives exponential decay. No infant recordings were fitted.',
    ['呈现次序|Presentation', 1, 1, '相对反应|Response', 'bar'],
    ([p, d]) => {
      const contrast = saturate((p + d - 30) / 4) - saturate((p - 30) / 4);
      return plot(
        range(10, (i) => Math.exp(-i / 2) + (i >= 6 ? contrast * Math.exp(-(i - 6) / 2) : 0)),
        [
          ['换音起声时间|New VOT', p + d, 'ms'],
          ['恢复增量|Recovery', contrast],
        ],
        6,
      );
    },
  ),
  lab(
    'auditory-attention-hillyard',
    [
      c('注意耳|Attend to', ['左耳|Left ear', '右耳|Right ear']),
      c('短音位置|Tone ear', ['左耳|Left ear', '右耳|Right ear'], 0, 0),
      r('注意增益|Attention gain', 0, 100, 5, 50, 50, '%'),
    ],
    '保持短音所在耳不变，只改变注意方向，比较早期负峰。|Keep the tone in one ear and switch attention. Compare the early negative peak.',
    '用正负高斯波叠加示意短音锁时平均，注意增益只作用于约 100 ms 的负成分。时间和幅度均为示意，未模拟晚期任务。|Sum Gaussian waves locked to a tone. Apply attention gain only to the negative component near 100 ms. Timing and scale are illustrative. Later tasks are omitted.',
    [time, -50, 2, relative],
    ([a, e, g]) => {
      const y = range(151, (i) => {
        const t = i * 2 - 50;
        return (
          0.42 * gauss((t - 45) / 13) -
          (1 + (e === a ? g / 100 : 0)) * gauss((t - 100) / 18) +
          0.55 * gauss((t - 180) / 27)
        );
      });
      return plot(
        y,
        [
          ['负峰|Negative peak', Math.min(...y)],
          ['施加增益|Applied gain', e === a ? g : 0, '%'],
        ],
        75,
      );
    },
  ),
  lab(
    'patterson-1976',
    [
      r('中心频率|Centre frequency', 500, 3000, 100, 1000, 1000, 'Hz'),
      r('凹口全宽|Full notch width', 0, 1200, 20, 0, 260, 'Hz'),
      r('带宽比例|Width ratio', 8, 24, 1, 13, 13, '%'),
    ],
    '逐步加宽对称凹口，观察滤波器内剩余噪声怎样改变。|Open a symmetric spectral gap. How much masking power remains in the filter?',
    '用高斯功率滤波器，默认半功率全宽取论文估计的 0.13 倍中心频率。每 5 Hz 积分一次，除以未挖槽功率。仅以相对噪声表示掩蔽。|Gaussian power filter. Default full half-power width follows the reported 0.13 of centre frequency. Integrate in 5 Hz bins relative to no notch. Noise power is a masking proxy.',
    ['偏离中心 (Hz)|Offset (Hz)', -600, 5, '通过的噪声功率|Passed noise power'],
    ([f, b, p]) => {
      const w = (f * p) / 100,
        pass = range(241, (i) => 2 ** -(((2 * (i - 120) * 5) / w) ** 2)),
        y = pass.map((v, i) => (Math.abs(i - 120) * 10 < b ? 0 : v));
      return plot(y, [
        ['半功率带宽|3 dB width', w, 'Hz'],
        ['剩余功率|Residual power', (100 * mean(y)) / mean(pass), '%'],
      ]);
    },
  ),
  lab(
    'bp-met-original',
    [
      r('朝动纤毛偏转|Towards kinocilium', -1, 1, 0.05, -0.5, 0.5, 'µm'),
      r('刺激持续|Duration', 10, 70, 5, 40, 40, 'ms'),
    ],
    '反转毛束偏转方向，比较电位的符号。|Reverse the displacement of the bundle. Does the potential change sign?',
    '牛蛙球囊摘要给出峰值灵敏度约 20 mV/µm 与幅度上限约 15 mV。用对称 tanh 饱和曲线及 3 ms 平滑近似，时间常数为假设。|Bullfrog saccule abstract reports peak sensitivity near 20 mV/µm and responses up to 15 mV. Use symmetric tanh saturation and an assumed 3 ms smoothing time.',
    [time, 0, 1, '电位变化 (mV)|Potential change (mV)'],
    ([d, w]) => {
      const v = 15 * Math.tanh((20 * d) / 15),
        step = (t: number) => 1 - Math.exp(-Math.max(0, t) / 3);
      return plot(
        range(101, (i) => v * (step(i - 10) - step(i - 10 - w))),
        [
          ['稳态电位|Plateau', v, 'mV'],
          ['局部斜率|Local slope', 20 * (1 - (v / 15) ** 2), 'mV/µm'],
        ],
        10 + w,
      );
    },
  ),
  lab(
    'house-bilger-performance-1977',
    [
      c('视觉线索|Visual cues', ['遮住口形|Hidden lips', '看见口形|Visible lips']),
      r('可察觉声段|Audible segments', 0, 12, 1, 8, 8),
      r('视觉可分辨段|Distinct lip cues', 0, 12, 1, 6, 6),
    ],
    '分别记下有声、能区分节奏和能认出词的次数。试着只打开视觉线索。|Score detection, rhythm and word identity separately. Add visual cues alone.',
    '用 12 个虚拟项目分开计分。可听段中一半提供节奏线索 R，单靠声音不能认词。仅看口形可辨 V 个。再用节奏补充剩余项目的 R/12，四舍五入计分。|Twelve fictional items. Half the audible segments carry rhythm but no audio-only word identity. When lips are visible, add the rounded fraction R/12 of the items missed by vision alone (V).',
    ['计分任务|Scoring task', 1, 1, '项目数|Item count', 'bar', ['D', 'R', 'V', 'V+R']],
    ([v, n, k]) => {
      const rhythm = Math.floor(n / 2),
        visual = v * k,
        joint = visual + Math.round(((12 - visual) * v * rhythm) / 12);
      return plot(
        [n, rhythm, visual, joint],
        [
          ['D 察觉|D Detected', n],
          ['R 节奏|R Rhythm', rhythm],
          ['V+R 合并认词|V+R Combined', joint],
        ],
      );
    },
  ),
];
