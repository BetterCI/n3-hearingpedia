export const tones = {
  id: 'virtual-mandarin-tones',
  title: '虚拟普通话声调感知实验室',
  intro: '合成二声至三声连续体，比较类别判断、ABX 区辨和声学线索。',
  readings: [
    {
      slug: 'mandarin-lexical-tone',
      title: '普通话汉语声调',
      view: 'identify',
    },
    {
      slug: 'fundamental-frequency',
      title: '基频',
      view: 'cues',
    },
    {
      slug: 'psychometric-function',
      title: '心理测量函数',
      view: 'identify',
    },
    {
      slug: 'speech-perception',
      title: '语音感知',
      view: 'abx',
    },
    {
      slug: 'pitch-perception',
      title: '音高感知',
      view: 'register',
    },
  ],
  color: '#ffb791',
  icon: 'M10 44Q80 68 148 13T330 12M10 46C100 47 125 110 195 98S265 49 330 32',
};
export const models = {
  id: 'virtual-auditory-models',
  title: '虚拟听觉计算模型实验室',
  intro: '对照两种滤波前端，追踪包络、CARFAC 增长曲线与 Carney 调制响应。',
  readings: [
    {
      slug: 'auditory-computational-models',
      title: '听觉计算模型',
      view: 'filters',
    },
    {
      slug: 'auditory-filter',
      title: '听觉滤波器',
      view: 'filters',
    },
    {
      slug: 'temporal-envelope',
      title: '时域包络',
      view: 'envelope',
    },
    {
      slug: 'carfac-cochlear-model',
      title: 'CARFAC 耳蜗模型',
      view: 'carfac',
    },
    {
      slug: 'carney-brainstem-modulation-model',
      title: 'Carney 脑干调制处理模型',
      view: 'carney',
    },
  ],
  color: '#7ae6d0',
  icon: 'M5 69L76 67Q104 6 126 78Q148 3 164 77Q180 19 194 67Q206 35 221 66T335 69',
};
export const attention = {
  id: 'virtual-attention-memory',
  title: '虚拟听觉注意与记忆实验室',
  intro: '跟踪指定声部，练习提示切换、延迟匹配与末音回溯。',
  readings: [
    {
      slug: 'auditory-attention',
      title: '听觉注意',
      view: 'focus',
    },
    {
      slug: 'signal-detection-theory',
      title: '信号检测论',
      view: 'focus',
    },
    {
      slug: 'listening-effort',
      title: '听觉努力',
      view: 'switch',
    },
    {
      slug: 'psychology',
      title: '心理学',
      view: 'nback',
    },
    {
      slug: 'psychoacoustics',
      title: '心理声学',
      view: 'delay',
    },
  ],
  color: '#f8cc81',
  icon: 'M10 65h27v-15h9v25h16V48H85v32h20V19h12v77h10V63h28V25h10v45h36V38h13v47h16V59h39v-26h9v44h20V55h32',
};
export const music = {
  id: 'virtual-music-perception',
  title: '虚拟音乐感知实验室',
  intro: '用短音序和节拍练习音程、旋律轮廓、节奏偏移、谐波融合与听觉期待。',
  readings: [
    {
      slug: 'music-perception',
      title: '音乐感知',
      view: 'contour',
    },
    {
      slug: 'pitch-perception',
      title: '音高感知',
      view: 'interval',
    },
    {
      slug: 'harmonicity',
      title: '谐波与谐波性',
      view: 'harmony',
    },
    {
      slug: 'timbre-perception',
      title: '音色感知',
      view: 'harmony',
    },
    {
      slug: 'psychoacoustics',
      title: '心理声学',
      view: 'beat',
    },
  ],
  color: '#dfb5ff',
  icon: 'M9 78h49V29h37v34h41v-9h37v30h30V16h28v19h37v40h65',
};
export const eeg = {
  id: 'virtual-auditory-eeg',
  title: '虚拟听觉脑电实验室',
  intro: '在模拟脑电中做基线校正、伪迹剔除、ERP 叠加、MMN 与 P300 差异波、时频分析和时延估计。',
  readings: [
    {
      slug: 'electroencephalography',
      title: '脑电图',
      view: 'artifacts',
    },
    {
      slug: 'auditory-evoked-potential',
      title: '听觉诱发电位',
      view: 'erp',
    },
    {
      slug: 'auditory-cortex',
      title: '听觉皮层',
      view: 'mmn',
    },
    {
      slug: 'auditory-attention',
      title: '听觉注意',
      view: 'p300',
    },
    {
      slug: 'power-spectral-estimation',
      title: '功率谱估计',
      view: 'time-frequency',
    },
    {
      slug: 'neural-speech-tracking',
      title: '言语神经跟踪',
      view: 'tracking',
    },
  ],
  color: '#9acbff',
  icon: 'M10 61L36 63L53 50L60 64L84 57L112 84L135 14L150 106L180 47L208 59L220 54L233 73L245 59L267 62L276 49L290 65L310 56L330 62',
};
export const speechInNoise = {
  id: 'virtual-speech-in-noise',
  title: '虚拟噪声下言语感知实验室',
  intro: '听普通话数字和生肖三元组，比较三种背景声，追踪识别阈值与双耳可懂度级差。',
  readings: [
    { slug: 'speech-intelligibility', title: '言语可懂度', view: 'fixed' },
    { slug: 'zodiac-in-noise', title: '生肖噪声测试', view: 'zodiac' },
    { slug: 'masking', title: '掩蔽', view: 'maskers' },
    { slug: 'psychometric-function', title: '心理测量函数', view: 'curve' },
    { slug: 'speech-reception-threshold', title: '言语接收阈', view: 'srt' },
    { slug: 'speech-audiometry', title: '言语测听', view: 'srt' },
    { slug: 'binaural-intelligibility-level-difference', title: '双耳可懂度级差', view: 'bild' },
    { slug: 'confusion-matrix', title: '混淆矩阵', view: 'fixed' },
  ],
  color: '#76ead3',
  icon: 'M8 60H18L23 43L28 77L34 25L40 91L47 39L53 75L61 50L68 63H123L130 29L137 88L144 14L150 101L156 37L162 76L168 44L174 69L179 57H230L236 39L242 81L248 24L254 92L260 44L266 72L273 51L280 60H332',
};
export const spatialLab = {
  id: 'virtual-spatial-hearing',
  title: '虚拟双耳与空间听觉实验室',
  intro: '拖动声源、转动头部，拆开双耳时间差与声级差，再隐藏声源，画出自己的定位误差。',
  readings: [
    { slug: 'spatial-hearing', title: '空间听觉', view: 'field' },
    { slug: 'interaural-time-difference', title: '双耳时间差', view: 'cues' },
    { slug: 'interaural-level-difference', title: '双耳声级差', view: 'cues' },
    { slug: 'active-auditory-sensing', title: '听觉主动感知', view: 'turn' },
    { slug: 'binaural-integration', title: '双耳整合', view: 'bands' },
    { slug: 'masking', title: '掩蔽', view: 'release' },
    { slug: 'speech-intelligibility', title: '言语可懂度', view: 'release' },
    { slug: 'binaural-hearing', title: '双耳听觉', view: 'locate' },
  ],
  color: '#86e7fa',
  icon: 'M26 52C26 0 314 0 314 52S26 104 26 52M79 52C79 21 261 21 261 52S79 83 79 52M170 52L267 20M166 52a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M260 20a7 7 0 1 0 14 0a7 7 0 1 0 -14 0',
};
export const effortLab = {
  id: 'virtual-listening-effort',
  title: '虚拟听觉努力实验室',
  intro: '听普通话数字，给费力感打分，同时做方向判断，再比较识别、反应时间和回忆成绩。',
  readings: [
    { slug: 'listening-effort', title: '听觉努力', view: 'rating' },
    { slug: 'auditory-attention', title: '听觉注意', view: 'dual' },
    { slug: 'speech-intelligibility', title: '言语可懂度', view: 'listen' },
    { slug: 'masking', title: '掩蔽', view: 'listen' },
    { slug: 'psychology', title: '心理学', view: 'recall' },
  ],
  color: '#ffc798',
  icon: 'M8 87H57C88 87 91 28 127 28S174 87 239 87H330M8 91H86C113 91 128 11 172 11S236 91 330 91',
};
export const bilateralLab = {
  id: 'virtual-bimodal-bilateral-ci',
  title: '虚拟双模与双侧人工耳蜗实验室',
  intro: '切换单耳、双模和双侧人工耳蜗，比较低频补充、跨耳频带、处理延迟和侧方噪声。',
  readings: [
    { slug: 'cochlear-implant', title: '人工耳蜗', view: 'compare' },
    { slug: 'cochlear-implant-sound-perception', title: '人工耳蜗声音感知', view: 'compare' },
    { slug: 'hearing-aid', title: '助听器', view: 'acoustic' },
    { slug: 'vocoder', title: '声码器', view: 'mapping' },
    { slug: 'tonotopy', title: '频位映射关系', view: 'mapping' },
    { slug: 'interaural-time-difference', title: '双耳时间差', view: 'timing' },
    { slug: 'interaural-level-difference', title: '双耳声级差', view: 'timing' },
    { slug: 'spatial-hearing', title: '空间听觉', view: 'shadow' },
    { slug: 'binaural-integration', title: '双耳整合', view: 'test' },
  ],
  color: '#8de6da',
  icon: 'M10 56H35L40 35L46 77L52 24L59 89L67 44L73 64H111Q137 62 150 37L165 12M111 62Q136 64 151 85L165 103M330 56H295L290 42L284 71L277 28L271 79L264 36L257 56H229Q204 55 190 34L176 12M229 55Q203 59 190 83L176 103',
};
export const researchLabs = [tones, speechInNoise, spatialLab, effortLab, bilateralLab, models, attention, music, eeg];
