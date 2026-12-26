export const immittance = {
  title: '虚拟声导抗检查室',
  id: 'virtual-immittance',
  intro: '模拟双耳扫压，判读鼓室图，比较同侧与对侧声反射。',
  readings: [
    { slug: 'acoustic-immittance-tympanometry', title: '声导抗与鼓室测量', view: 'tymp' },
    { slug: 'outer-middle-ear-transmission', title: '外耳与中耳传声', view: 'wideband' },
    { slug: 'audiology', title: '听力学', view: 'reflex' },
    { slug: 'pure-tone-audiometry', title: '纯音测听', view: 'tymp' },
    { slug: 'hearing-loss', title: '听力损失', view: 'quiz' },
    { slug: 'audiometric-calibration', title: '听力测量校准', view: 'tymp' },
  ],
} as const;
