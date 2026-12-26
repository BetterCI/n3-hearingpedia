export const speechRoom = {
  id: 'virtual-speech-audiometry',
  title: '虚拟言语测听室',
  intro: '模拟识词计分，追踪安静与噪声中的言语接收阈，比较识别曲线。',
  readings: [
    { slug: 'speech-audiometry', title: '言语测听', view: 'pi' },
    { slug: 'speech-reception-threshold', title: '言语接收阈', view: 'srt' },
    { slug: 'speech-intelligibility', title: '言语可懂度', view: 'noise' },
    { slug: 'speech-perception', title: '语音感知', view: 'words' },
    { slug: 'pure-tone-audiometry', title: '纯音测听', view: 'srt' },
    { slug: 'audiometric-calibration', title: '听力测量校准', view: 'noise' },
    { slug: 'hearing-loss', title: '听力损失', view: 'pi' },
    { slug: 'audiology', title: '听力学', view: 'words' },
  ],
} as const;
