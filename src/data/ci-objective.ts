export const objective = {
  id: 'virtual-ci-objective',
  title: '虚拟人工耳蜗客观检查室',
  intro: '从阻抗复测和 ECAP 判读，探索神经恢复、空间扩散与 eABR。',
  readings: [
    { slug: 'cochlear-implant-programming-and-mapping', title: '人工耳蜗编程与调机', view: 'growth' },
    { slug: 'cochlear-implant', title: '人工耳蜗', view: 'impedance' },
    { slug: 'electrically-stimulated-auditory-nerve-models', title: '电刺激听神经计算模型', view: 'ecap' },
    { slug: 'auditory-nerve', title: '听神经', view: 'recovery' },
    { slug: 'auditory-evoked-potential', title: '听觉诱发电位', view: 'ecap' },
    { slug: 'auditory-brainstem-response', title: '听觉脑干反应', view: 'eabr' },
    { slug: 'channel-interaction', title: '通道相互作用', view: 'soe' },
    { slug: 'masking', title: '掩蔽', view: 'artifact' },
    { slug: 'temporal-resolution', title: '时域分辨率', view: 'recovery' },
    { slug: 'cochlear-implant-coding-strategies', title: '人工耳蜗信号处理策略', view: 'soe' },
    { slug: 'dynamic-range', title: '动态范围', view: 'growth' },
  ],
} as const;
export const pages = [
  ['impedance', '阻抗遥测'],
  ['ecap', 'ECAP 波形'],
  ['growth', '增长曲线与阈值'],
  ['artifact', '刺激伪迹'],
  ['recovery', '神经恢复'],
  ['soe', '空间扩散'],
  ['eabr', 'eABR'],
] as const;
export type Page = (typeof pages)[number][0];
export const scenarios = ['复测对照', '参考阵列', 'E6 ECAP 未检出'];
export const tasks = [
  ['阻抗变化', 'E4 和 E9 都有初测提示。复测阵列后，哪一个仍需复核？', 'impedance', 3],
  ['标记波峰', '在 E6 的两次记录上寻找共同的谷和峰，再与自动标记比较。', 'ecap', 5],
  ['阈值比较', '比较最低检出级与拟合截距。切换到 E11，看微弱响应能否支持外推。', 'growth', 5],
  ['掩蔽不足', '让掩蔽后的探测反应残留 60%，对照相减结果与已知神经成分。', 'artifact', 5],
  ['恢复到一半', '把时间常数从 0.9 调到 1.8 ms。探测反应恢复到一半，需要的间隔会加倍吗？', 'recovery', 5],
  ['比较扩散宽度', '在参考阵列上固定探测电极 E6，增大扩散参数。再改用 E1，观察半高全宽。', 'soe', 5],
  ['分辨脑干波峰', '对照全程和放大记录。只将 eV 后移 0.8 ms，观察 eIII–eV 峰间期。', 'eabr', 5],
] as const;
