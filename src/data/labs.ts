export const series = [
  {id:'speech', title:'从分频到语音重合成'},
  {id:'listening', title:'听觉感知'},
  {id:'engineering', title:'信号分析与听觉设备'},
] as const;

// One reading list drives both the lab's section links and the invitations in the articles.
export const labs = [
  {
    group: 'speech',
    slug: 'auditory-filter',
    stage: '分频',
    title: '听觉滤波器',
    english: 'Auditory filter',
    question: '在 1,000 Hz 附近挖去一段噪声，还有多少噪声能通过这个听觉通道？',
    readings: [
      { slug: 'auditory-filter', section: '凹口噪声与阈值曲线', topic: '对照图 3 的两种凹口' },
      { slug: 'masking', section: '从噪声谱密度到通道内的干扰', topic: '从噪声谱密度到通道内的干扰' },
      { slug: 'frequency-resolution', section: '凹口噪声与滤波器拟合', topic: '怎样从测量结果估计带宽' },
    ],
  },
  {
    group: 'speech',
    slug: 'temporal-envelope',
    stage: '提取包络',
    title: '时域包络',
    english: 'Temporal envelope',
    question: '一个音忽强忽弱，怎样让它起伏得更快，又让每次起伏更明显？',
    readings: [
      { slug: 'temporal-envelope', section: '调制深度与调制频率', topic: '从包络峰谷计算调制深度' },
      { slug: 'amplitude-modulation', section: '二幅度调制深度包络与平均能量', topic: '为什么要控制平均功率' },
      { slug: 'temporal-fine-structure', section: '与包络词条一致的分解', topic: '包络之内的快速振荡' },
    ],
  },
  {
    group: 'speech',
    slug: 'vocoder',
    stage: '重合成',
    title: '噪声声码器',
    english: 'Noise vocoder',
    question: '把同一句话分成 4、8 或 16 个频带，用噪声重新合成。你还能听出哪些词？',
    readings: [
      { slug: 'vocoder', section: '通道划分与有效独立信息', topic: '频带边界和有效通道数' },
      { slug: 'speech-intelligibility', section: '时域包络与调制信息', topic: '哪些线索帮助我们听懂话语' },
      { slug: 'cochlear-implant-sound-perception', section: '声码器模拟与试听演示', topic: '试听材料的来源和模拟的局限' },
    ],
  },
  {
    group: 'listening',
    slug: 'spatial-hearing',
    stage: '双耳线索',
    title: '声音偏向哪一侧？',
    english: 'ITD & ILD',
    question: '如果声音先到左耳，右耳却听得更响，你会把声音听在哪一侧？',
    readings: [
      { slug: 'interaural-time-difference', section: '先约定哪一耳先到', topic: '什么叫左耳领先' },
      { slug: 'interaural-level-difference', section: '知觉任务辨别侧向化定位和融合', topic: '两耳声级与时间线索发生冲突' },
      { slug: 'spatial-hearing', section: '双耳时间差与双耳声级差', topic: '从侧化到空间定位' },
    ],
  },
  {
    group: 'listening',
    slug: 'missing-fundamental',
    stage: '音高',
    title: '缺失基频',
    english: 'Missing fundamental',
    question: '去掉最低的谱线，再逐个关闭谐波。音高会跟着最低频率一起变吗？',
    readings: [
      { slug: 'pitch-perception', section: '纯音谐波复合音与缺失基频', topic: '听到的音高从哪里来' },
      { slug: 'fundamental-frequency', section: '谐波编号最大公因数与观察时间', topic: '根据谐波序号判断周期' },
      { slug: 'harmonicity', section: '缺少基频分量不等于缺少共同周期', topic: '共同周期和最低谱线' },
    ],
  },
  {
    group: 'listening',
    slug: 'auditory-streaming',
    stage: '场景分析',
    title: '一条还是两条声流？',
    english: 'Auditory streaming',
    question: '让高低两个音交替出现。你听到一个连贯的节奏，还是两串各自重复的声音？',
    readings: [
      { slug: 'auditory-scene-analysis', section: '交替音序列与声流形成', topic: '同一串声音的两种分组' },
      { slug: 'albert-bregman', section: '时间积累声流不只由当前一对声音决定', topic: '持续聆听会改变什么' },
      { slug: 'auditory-attention', section: '声源形成与目标选择相互作用', topic: '专注某一串声音时的变化' },
    ],
  },
  {
    group: 'engineering',
    slug: 'ci-coding',
    stage: '人工耳蜗',
    title: 'CIS 与 ACE 编码',
    english: 'Channel selection',
    question: '同一段语音，固定使用全部通道和每轮只选最强的几个通道，电极刺激图有何不同？',
    readings: [
      { slug: 'cochlear-implant-coding-strategies', section: 'ace先选-maxima再按位置安排脉冲', topic: '怎样先选通道，再安排时序' },
      { slug: 'n-of-m-coding', section: '谱峰选择的数学描述', topic: '每轮从 M 个通道中选出 N 个' },
      { slug: 'cochlear-implant', section: 'cis谱峰选择与时域表征', topic: '从声音处理到电极刺激' },
    ],
  },
  {
    group: 'engineering',
    slug: 'compression',
    stage: '助听器',
    title: '宽动态范围压缩',
    english: 'WDRC',
    question: '响声刚结束，后面的轻声能立刻恢复到原来的输出声级吗？',
    readings: [
      { slug: 'wide-dynamic-range-compression', section: '指数时间常数不等于标准测试时间', topic: '对照图 2 的增益恢复过程' },
      { slug: 'hearing-aid', section: '压缩速度与时域信息', topic: '增益变化怎样影响时域信息' },
      { slug: 'dynamic-range', section: '宽动态范围压缩与增益', topic: '比较输入和输出的变化范围' },
    ],
  },
  {
    group: 'engineering',
    slug: 'fft',
    stage: '信号处理',
    title: 'FFT 与频谱泄漏',
    english: 'Spectral leakage',
    question: '增加 FFT 点数和延长观察时间，哪一种能让两条靠得很近的谱峰分开？',
    readings: [
      { slug: 'digital-signal-processing', section: '窗函数同时改变泄漏-主瓣和幅度', topic: '截取信号时发生了什么' },
      { slug: 'spectrum-and-power-spectral-density', section: '主瓣旁瓣与相干增益', topic: '读懂窗函数的主瓣和旁瓣' },
      { slug: 'power-spectral-estimation', section: '更长的观测与更多的-fft-点', topic: '零填充和分辨率' },
    ],
  },
] as const;

export type Lab = typeof labs[number];
