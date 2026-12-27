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
export const researchLabs = [tones, models, attention, music, eeg];
