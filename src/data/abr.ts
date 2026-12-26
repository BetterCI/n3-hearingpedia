export const abr = {
  id: 'virtual-abr',
  title: '虚拟听觉脑干反应检查室',
  intro: '标记 I、III、V 波，比较重复记录，练习估计 ABR 响应阈值。',
  readings: [
    { slug: 'auditory-brainstem-response', title: '听觉脑干反应', view: 'peaks' },
    { slug: 'auditory-evoked-potential', title: '听觉诱发电位', view: 'polarity' },
    { slug: 'auditory-nerve', title: '听神经', view: 'peaks' },
    { slug: 'auditory-pathway', title: '听觉通路', view: 'peaks' },
    { slug: 'otoacoustic-emissions', title: '耳声发射', view: 'threshold' },
    { slug: 'audiometric-calibration', title: '听力测量校准', view: 'threshold' },
    { slug: 'pure-tone-audiometry', title: '纯音测听', view: 'threshold' },
    { slug: 'audiology', title: '听力学', view: 'quiz' },
  ],
} as const;
