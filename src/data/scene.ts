export const sceneLab = {
  id: 'virtual-auditory-scene',
  title: '虚拟听觉场景分析实验室',
  intro: '从交替纯音到双路语音，改变分组线索，记录你听到的声流和知觉转换。',
  readings: [
    { slug: 'auditory-scene-analysis', title: '听觉场景分析', view: 'streaming' },
    { slug: 'albert-bregman', title: '阿尔伯特·布雷格曼', view: 'buildup' },
    { slug: 'psychoacoustics', title: '心理声学', view: 'switching' },
    { slug: 'harmonicity', title: '谐波与谐波性', view: 'grouping' },
    { slug: 'temporal-envelope', title: '时域包络', view: 'coherence' },
    { slug: 'auditory-illusion', title: '听觉幻觉', view: 'continuity' },
    { slug: 'auditory-attention', title: '听觉注意', view: 'attention' },
    { slug: 'spatial-hearing', title: '空间听觉', view: 'cocktail' },
    { slug: 'masking', title: '掩蔽', view: 'continuity' },
    { slug: 'speech-intelligibility', title: '言语可懂度', view: 'cocktail' },
    { slug: 'amplitude-modulation', title: '幅度调制与频率调制', view: 'coherence' },
  ],
} as const;
export type SceneId = (typeof sceneLab.readings)[number]['view'];
export type Knob = [label: string, unit: string, min: number, max: number, step: number, initial: number];
export interface Scene {
  id: SceneId;
  title: string;
  question: string;
  guide: string;
  prompt: string;
  answers: [string, string];
  layers: [string, string];
  knobs: Knob[];
  comparisons: [string, number[]][];
  // In balanced runs only the first control varies. Switching holds everything fixed.
  levels: number[];
  protocol: string;
  paper: [string, string];
  study: string;
}
const gap: Knob = ['频率间隔', '半音', 1, 16, 1, 6];
const beat: Knob = ['起音间隔', 'ms', 80, 240, 10, 140];
const streams: [string, string] = ['低音 A', '高音 B'];
const choice: [string, string] = ['一条声流', '两条声流'];
export const scenes: Scene[] = [
  {
    id: 'streaming',
    title: '声流分离',
    question: '同一串高低音，你听到几条声流？',
    guide: '听 A–B–A 加一拍空白。先试着跟随完整的三连音，再只追踪高音 B。改变频差时，保持起音间隔不变。',
    prompt: '整段听下来，哪种听法占主导？',
    answers: choice,
    layers: streams,
    knobs: [gap, beat, ['低音频率', 'Hz', 250, 550, 25, 400]],
    comparisons: [
      ['频差小', [2, 140, 400]],
      ['频差大', [12, 140, 400]],
    ],
    levels: [2, 6, 12],
    protocol:
      '比较三个频差下报告两条声流的比例。这里用重复的 ABA– 序列和主观报告，原研究还考察快速音序的顺序判断。',
    paper: ['Bregman & Campbell · 1971', 'https://pubmed.ncbi.nlm.nih.gov/5567132/'],
    study: 'auditory-streaming',
  },
  {
    id: 'buildup',
    title: '时间积累',
    question: '多听几组，结尾的节奏会变吗？',
    guide: '每组都以同一个低音开始。只报告最后一组的听法。两次试听之间留一点安静时间，再从头听。',
    prompt: '最后一组听起来像几条声流？',
    answers: choice,
    layers: streams,
    knobs: [['重复组数', '组', 2, 32, 1, 12], gap, beat],
    comparisons: [
      ['短序列', [3, 6, 140]],
      ['长序列', [24, 6, 140]],
    ],
    levels: [3, 10, 24],
    protocol: '固定频差和节拍，比较不同长度序列的末端报告。每次重新起播，不能把不同试次连成同一次知觉变化。',
    paper: ['Hupé & Pressnitzer · 2012', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3282313/'],
    study: 'auditory-streaming',
  },
  {
    id: 'switching',
    title: '知觉双稳态',
    question: '声音保持不变，听法会自己切换吗？',
    guide:
      '听法明确时先按 1 或 2，之后仅在听法改变时再按。也可以点下方按钮。首次报告前的时间留空，听法一直不变也有效。',
    prompt: '播放中持续报告，一旦改变就切换。',
    answers: choice,
    layers: streams,
    knobs: [gap, beat, ['聆听时长', 's', 8, 60, 2, 20]],
    comparisons: [
      ['短练习', [6, 140, 8]],
      ['长观察', [6, 140, 40]],
    ],
    levels: [],
    protocol:
      '固定所有参数，重复聆听相同序列。保留首次报告和每次切换时刻，观察两种听法的持续时间。这里只做听觉部分，采用较短的观察窗。',
    paper: ['Pressnitzer & Hupé · 2006', 'https://pubmed.ncbi.nlm.nih.gov/16824924/'],
    study: 'auditory-streaming',
  },
  {
    id: 'grouping',
    title: '同时分组',
    question: '哪一个分音会从复合音里跳出来？',
    guide:
      '先单听第三分音，再听完整复合音。基频为 200 Hz，调节第三分音的起音提前量与频率偏移，其余四个分音始终同时出现。',
    prompt: '第三分音听起来像独立的声音吗？',
    answers: ['融在一起', '独立听到'],
    layers: ['其余分音', '第三分音'],
    knobs: [
      ['起音提前', 'ms', 0, 250, 10, 80],
      ['频率偏移', '%', -10, 10, 1, 0],
    ],
    comparisons: [
      ['同时起音', [0, 0]],
      ['提前起音', [180, 0]],
      ['偏离谐波', [0, 8]],
    ],
    levels: [0, 80, 180],
    protocol: '固定调谐偏移，只改变第三分音的起音。这里用五分音复合音替代元音，用独立感报告替代原文的元音判断。',
    paper: ['Darwin & Sutherland · 1984', 'https://doi.org/10.1080/14640748408402155'],
    study: 'timbre',
  },
  {
    id: 'coherence',
    title: '时间相干性',
    question: '相隔很远的声音一起起伏，会听成一个整体吗？',
    guide: '两路载频为 400 与 1,200 Hz。保持起伏次数不变，移动一路的调制相位。对照波形峰谷与听到的同步感。',
    prompt: '两路声音的起伏听起来一致吗？',
    answers: ['交错起伏', '一起起伏'],
    layers: ['低频包络', '高频包络'],
    knobs: [
      ['调制相位差', '°', 0, 180, 15, 0],
      ['调制频率', 'Hz', 2, 12, 1, 4],
      ['调制深度', '%', 20, 100, 5, 90],
    ],
    comparisons: [
      ['同相', [0, 4, 90]],
      ['反相', [180, 4, 90]],
    ],
    levels: [0, 90, 180],
    protocol:
      '比较相位差与主观同步感。这里用连续调幅音演示同步线索，改变的是零时延的包络相关，不等于改变频域相干幅值。',
    paper: ['Elhilali 等 · 2009', 'https://pubmed.ncbi.nlm.nih.gov/19186172/'],
    study: 'temporal-envelope',
  },
  {
    id: 'continuity',
    title: '听觉连续性',
    question: '被噪声盖住的纯音，听起来还在吗？',
    guide: '500 Hz 纯音在每个空缺中都已关断。先单听纯音核对缺口，再加入噪声。比较相同缺口在不同噪声强度下的听感。',
    prompt: '纯音在噪声段听起来是否延续？',
    answers: ['明显中断', '仿佛延续'],
    layers: ['间断纯音', '填充噪声'],
    knobs: [
      ['噪声相对级', 'dB', -24, 18, 3, 9],
      ['空缺时长', 'ms', 60, 300, 20, 140],
    ],
    comparisons: [
      ['弱噪声', [-18, 140]],
      ['强噪声', [15, 140]],
    ],
    levels: [-18, 0, 15],
    protocol:
      '固定缺口长度，改变填充白噪声相对纯音的数字有效值。记录连续感，不把主观延续解读成缺口内确有纯音。此处未复现原文的掩蔽谱形操纵。',
    paper: ['Riecke 等 · 2012', 'https://pubmed.ncbi.nlm.nih.gov/22457512/'],
    study: 'continuity',
  },
  {
    id: 'attention',
    title: '选择性注意',
    question: '只追踪高音时，你能发现一次变响吗？',
    guide: '注意高音 B。序列中总有一个音变响，可能是高音，也可能是低音。只在高音变响时回答“有”。',
    prompt: '高音 B 有没有变响一次？',
    answers: ['没有', '有'],
    layers: streams,
    knobs: [['增强量', 'dB', 1, 10, 1, 5], gap, beat],
    comparisons: [
      ['较难', [2, 6, 140]],
      ['较易', [8, 6, 140]],
    ],
    levels: [2, 5, 8],
    protocol:
      '每个增强量下，高音目标与低音干扰次数相同。对照命中、虚报和正确率。这里用单次强度变化任务练习选择性注意，未设置原文的分心任务。',
    paper: ['Carlyon 等 · 2001', 'https://pubmed.ncbi.nlm.nih.gov/11248927/'],
    study: 'auditory-streaming',
  },
  {
    id: 'cocktail',
    title: '鸡尾酒会',
    question: '两句语音分开摆放，目标更容易跟上吗？',
    guide:
      '建议用耳机。在正式实验前先单听目标片段。两段取自同一位朗读者。分离度为零时两路居中，增大后目标偏左、干扰偏右。',
    prompt: '这一次能一直跟住目标句吗？',
    answers: ['中途跟丢', '能够跟住'],
    layers: ['目标句', '干扰句'],
    knobs: [
      ['左右分离', '%', 0, 100, 5, 60],
      ['输入信噪比', 'dB', -12, 12, 2, 0],
    ],
    comparisons: [
      ['居中', [0, 0]],
      ['分开', [90, 0]],
    ],
    levels: [0, 50, 100],
    protocol:
      '左右等功率声像会同时改变两耳各自的信噪比。百分比是声像控制量，不代表空间角度。这里只比较重复材料的主观跟随感，不能据此估计识词率或单独量化双耳去掩蔽。',
    paper: ['空间分离与言语掩蔽研究 · 2005', 'https://pubmed.ncbi.nlm.nih.gov/16334903/'],
    study: 'cocktail',
  },
];
export const defaults = (s: Scene) => s.knobs.map((k) => k[5]);
export const conditions = (s: Scene, values: number[]) => (s.levels.length ? s.levels : [values[0]]);
export const unit = (s: Scene, i: number, v: number) => v + (s.knobs[i][1] === '°' ? '' : ' ') + s.knobs[i][1];
