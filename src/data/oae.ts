export const oae = {
  id: 'virtual-oae',
  title: '虚拟耳声发射检查室',
  intro: '比较瞬态波形与畸变产物，练习控制噪声和判读双耳筛查记录。',
  readings: [
    { slug: 'otoacoustic-emissions', title: '耳声发射', view: 'dp' },
    { slug: 'outer-hair-cell', title: '外毛细胞', view: 'dp' },
    { slug: 'cochlea', title: '耳蜗', view: 'te' },
    { slug: 'auditory-brainstem-response', title: '听觉脑干反应', view: 'quiz' },
    { slug: 'acoustic-immittance-tympanometry', title: '声导抗与鼓室测量', view: 'screen' },
    { slug: 'hearing-loss', title: '听力损失', view: 'screen' },
    { slug: 'audiology', title: '听力学', view: 'screen' },
  ],
} as const;
