export const ciMap = {
  id: 'virtual-ci-mapping',
  title: '虚拟人工耳蜗调机室',
  intro: '逐电极调节 T、C 水平，重分配频带，试听两套方案的差别。',
  readings: [
    { slug: 'cochlear-implant-programming-and-mapping', title: '人工耳蜗编程与调机', view: 'map' },
    { slug: 'cochlear-implant', title: '人工耳蜗', view: 'map' },
    { slug: 'cochlear-implant-coding-strategies', title: '人工耳蜗信号处理策略', view: 'curve' },
    { slug: 'cochlear-implant-sound-perception', title: '人工耳蜗声音感知', view: 'listen' },
    { slug: 'dynamic-range', title: '动态范围', view: 'map' },
    { slug: 'temporal-envelope', title: '时域包络', view: 'curve' },
    { slug: 'vocoder', title: '声码器', view: 'listen' },
    { slug: 'channel-interaction', title: '通道相互作用', view: 'bands' },
  ],
} as const;
export const tabs = [
  ['map', '电极调节'],
  ['bands', '频率分配'],
  ['curve', '输入与输出'],
  ['listen', '对比试听'],
] as const;
export const lessons = [
  ['同样宽度，位置不同', '锁定 E6 的动态范围，再改变 T。比较两条曲线的上下边界和相对输出。', 'map'],
  [
    '关闭电极后，原频带去哪了？',
    '关闭 E5 至 E8。切换两种分配方式，检查频率缺口和其余电极的输入频带。',
    'bands',
  ],
  ['压缩改变了什么？', '比较两套方案在 −40、−20 和 0 dB 相对输入时的输出。留意差异在哪一端消失。', 'curve'],
  [
    '比较高频信息',
    '用同一段语音对照完整阵列和关闭高频端四个电极的方案。切换等均方根试听，再比较音色。',
    'listen',
  ],
] as const;
