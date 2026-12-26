export const realEar = {
  id: 'virtual-real-ear',
  title: '虚拟真耳测量室',
  intro: '对照三种声级的言语响应，调节六个频带，检验目标匹配。',
  readings: [
    { slug: 'real-ear-measurement', title: '真耳测量', view: 'speech' },
    { slug: 'hearing-aid', title: '助听器', view: 'gains' },
    { slug: 'hearing-aid-prescription', title: '助听器处方公式', view: 'speech' },
    { slug: 'wide-dynamic-range-compression', title: '宽动态范围压缩', view: 'speech' },
    { slug: 'outer-middle-ear-transmission', title: '外耳与中耳传声', view: 'probe' },
    { slug: 'audiometric-calibration', title: '听力测量校准', view: 'recd' },
  ],
} as const;
