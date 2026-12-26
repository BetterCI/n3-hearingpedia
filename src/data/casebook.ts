export const casebook = {
  id: 'virtual-cases',
  title: '虚拟听力学综合病例中心',
  intro: '从一份报告出发，选择检查、对照双耳结果，练习用证据解释七个听力学病例。',
  readings: [
    { slug: 'audiology', title: '听力学', caseId: '01' },
    { slug: 'pure-tone-audiometry', title: '纯音测听', caseId: '02' },
    { slug: 'acoustic-immittance-tympanometry', title: '声导抗与鼓室测量', caseId: '01' },
    { slug: 'otoacoustic-emissions', title: '耳声发射', caseId: '03' },
    { slug: 'hearing-loss', title: '听力损失', caseId: '04' },
    { slug: 'masking', title: '掩蔽', caseId: '05' },
    { slug: 'auditory-brainstem-response', title: '听觉脑干反应', caseId: '06' },
    { slug: 'auditory-nerve', title: '听神经', caseId: '06' },
    { slug: 'speech-audiometry', title: '言语测听', caseId: '07' },
    { slug: 'speech-reception-threshold', title: '言语接收阈', caseId: '07' },
  ],
} as const;
export const tests = ['tone', 'tymp', 'oae', 'abr', 'speech'] as const;
export type Test = (typeof tests)[number];
export const rooms = {
  tone: {
    title: '纯音测听',
    chart: '双耳听力图',
    link: 'virtual-audiometry',
    hash: 'masking',
    note: '气导 250–8,000 Hz · 骨导 250–4,000 Hz',
  },
  tymp: {
    title: '声导抗',
    chart: '双耳鼓室图',
    link: 'virtual-immittance',
    hash: 'tymp',
    note: '探测音 226 Hz · 原始声导纳',
  },
  oae: {
    title: '耳声发射',
    chart: '畸变产物耳声发射',
    link: 'virtual-oae',
    hash: 'screen',
    note: 'DPOAE · 平均 64 次 · 按 f₂ 标点',
  },
  abr: {
    title: '脑干反应',
    chart: '短声 ABR',
    link: 'virtual-abr',
    hash: 'threshold',
    note: '每条平均 256 次 · 触发后 0–12 ms',
  },
  speech: {
    title: '言语测听',
    chart: '安静下识词曲线',
    link: 'virtual-speech-audiometry',
    hash: 'pi',
    note: '模拟曲线 · 圆点为 70 dB HL 识词成绩',
  },
} as const;
type Question = { options: [string, string, string]; answer: number; reason: string };
export interface Profile {
  id: string;
  title: string;
  age: number;
  history: string;
  task: string;
  tone: number;
  tymp: [number, number];
  attenuation: [number[], number[]];
  onset: [number | null, number | null];
  unstable?: boolean;
  repeatPrompt?: string;
  start: Test;
  focus: 0 | 1;
  keys: [Test, Test];
  rationale: string;
  interpret: Question;
  plan: Question;
}
const clear = [0, 0, 0, 0, 0, 0],
  weak = [17, 18, 20, 18, 20, 20],
  high = [0, 1, 4, 13, 18, 22];
export const profiles: Profile[] = [
  {
    id: '01',
    title: '右耳发闷',
    age: 34,
    history: '“最近右耳像塞了棉花，接电话时总想换到左边。” 这次带来了双耳听力图。',
    task: '右耳低频的气骨导差，有没有中耳测量结果可以相互印证？',
    tone: 1,
    tymp: [4, 7],
    attenuation: [weak, clear],
    onset: [40, 30],
    start: 'tone',
    focus: 0,
    keys: ['tone', 'tymp'],
    rationale:
      '右耳 500 Hz 气导 40、骨导 10 dB HL，相差 30 dB。同耳鼓室图平坦，等效耳道容积为 1.10 mL。两份记录共同支持传声环节可能受影响。',
    interpret: {
      options: ['双耳高频气骨导同步下降', '右耳存在传导性成分的线索', '右耳发射较弱即可定位耳蜗损伤'],
      answer: 1,
      reason: '中耳传输也会影响耳声发射。平坦图不能直接确定具体病因。',
    },
    plan: {
      options: ['结合耳镜结果，复核密闭和掩蔽骨导', '直接把平坦图记成中耳积液', '以左耳听阈替代右耳的骨导值'],
      answer: 0,
      reason: '复核外耳道、鼓膜、记录质量和骨导耳侧，能进一步解释气骨导差。',
    },
  },
  {
    id: '02',
    title: '听漏提示音',
    age: 58,
    history: '“同事听见了门禁的高音提示，我却常常错过。开会时也容易漏听几个字。” 已有一份耳声发射记录。',
    task: '行为阈值与耳蜗声学输出在哪个频段出现相近的变化？',
    tone: 2,
    tymp: [0, 7],
    attenuation: [high, high],
    onset: [50, 50],
    start: 'oae',
    focus: 0,
    keys: ['tone', 'oae'],
    rationale:
      '双耳 500 Hz 气导均为 15 dB HL，4 kHz 分别为 55 和 60 dB HL，同频骨导仅低 5 dB。DPOAE 在较高频点也较弱。',
    interpret: {
      options: [
        '只有右耳低频存在明显气骨导差',
        '短声 ABR 可给出逐频听阈',
        '两耳高频气骨导阈值升高，发射也减弱',
      ],
      answer: 2,
      reason: '两类记录的频率趋势一致。发射声压级与听阈使用不同参考标度，不能直接相减或按一比一换算。',
    },
    plan: {
      options: ['从 4 kHz 发射值推算言语识别率', '补充言语及噪声中听辨评估', '把 8 kHz 气导值同时填入骨导栏'],
      answer: 1,
      reason: '频点记录不能说明实际交流表现，言语相关评估更贴近本例的主诉。',
    },
  },
  {
    id: '03',
    title: '复测请求',
    age: 26,
    history: '“上次说左耳的结果不确定，平时我没觉得哪边听不清。” 初测时探头有过松动。',
    task: '核对左耳发射的初测和复测，再用中耳记录检查传声线索。',
    tone: 0,
    tymp: [0, 7],
    attenuation: [clear, clear],
    onset: [30, 30],
    unstable: true,
    repeatPrompt: '请在耳声发射页完成左耳复测',
    start: 'oae',
    focus: 1,
    keys: ['oae', 'tymp'],
    rationale:
      '左耳初测探头不稳，不能判读。重新固定后 5/6 个频点达到本题判据，左耳鼓室图有清楚的单峰。初测质量是解释差异的关键。',
    interpret: {
      options: [
        '初测质量不足，复测才可用于本题判断',
        '初测已证明左耳存在听力损失',
        '发射复测通过即可排除所有听觉困难',
      ],
      answer: 0,
      reason: '先处理技术问题，再比较有效记录。鼓室图提供中耳信息，不能代替发射复测。',
    },
    plan: {
      options: ['删掉初测，只保留较好的结果', '把两次达标频点合并计算', '分别记录质量和结果，按主诉补充评估'],
      answer: 2,
      reason: '独立保留初测与复测，才能说明差异来自哪一步。不能跨次拼接频点。',
    },
  },
  {
    id: '04',
    title: '两边都吃力',
    age: 62,
    history: '“听电视得把音量开大，两边都费劲，右边更明显。” 随访资料里有一份鼓室图。',
    task: '结合双耳气骨导和鼓室图，判断右耳的问题能否完全由传声环节解释。',
    tone: 3,
    tymp: [4, 2],
    attenuation: [weak, weak],
    onset: [null, 60],
    start: 'tymp',
    focus: 0,
    keys: ['tone', 'tymp'],
    rationale:
      '右耳 2 kHz 气导 65、骨导 35 dB HL，仍相差 30 dB。右耳骨导在多个频点升高，鼓室图又近似平坦，提示可能有多种成分。',
    interpret: {
      options: [
        '右耳骨导在所有频点均接近 0 dB HL',
        '右耳兼有骨导升高和气骨导差',
        '两耳发射弱即可解释全部气骨导差',
      ],
      answer: 1,
      reason: '骨导升高与气骨导差需要分别解释。平坦鼓室图提供中耳线索，不能说明骨导为何升高。',
    },
    plan: {
      options: [
        '核实分耳掩蔽骨导，结合耳镜和言语评估',
        '把气骨导差全部当作耳蜗损失',
        '直接用 ABR 替代骨导阈值',
      ],
      answer: 0,
      reason: '先确认分耳信息可靠，再结合其他证据评价不同环节。',
    },
  },
  {
    id: '05',
    title: '换边接听',
    age: 45,
    history: '“同一个电话换到左边，声音就小了很多。” 既往记录显示双耳差异较大。',
    task: '对照纯音测听和脑干反应，哪些左耳项目到了量程上限仍未检出？',
    tone: 4,
    tymp: [0, 4],
    attenuation: [clear, weak],
    onset: [30, null],
    start: 'tone',
    focus: 1,
    keys: ['tone', 'abr'],
    rationale:
      '左耳 4 kHz 气导在 100 dB HL 有应答。同耳 8 kHz 气导到 100 dB HL、4 kHz 骨导到 70 dB HL 仍无应答。短声 ABR 到 60 dB nHL 仍未检出。这三项都不能把上限当作阈值。',
    interpret: {
      options: [
        '左耳 8 kHz 阈值就是 100 dB HL',
        '左耳完全没有任何声音感知',
        '存在明显耳间差异，部分阈值尚未测得',
      ],
      answer: 2,
      reason: '区分在上限有应答与上限仍无应答。不同检查的上限、刺激和单位也不相同。',
    },
    plan: {
      options: [
        '用上限数值补齐平均听阈',
        '保留无应答标记，核对掩蔽及耳侧归属',
        '将右耳波形复制到左耳作参考阈值',
      ],
      answer: 1,
      reason: '耳间差异明显时应注意交叉听觉。保留未测得的项目，避免用虚构数值填补。',
    },
  },
  {
    id: '06',
    title: '听到却听不清',
    age: 29,
    history: '“声音能听到，左边听人说话却不够清楚。” 已有一份短声诱发电位记录。',
    task: '比较左耳耳蜗声学输出和早期神经反应，两项结果是否一致？',
    tone: 0,
    tymp: [0, 7],
    attenuation: [clear, clear],
    onset: [30, null],
    start: 'abr',
    focus: 1,
    keys: ['oae', 'abr'],
    rationale:
      '左耳发射有 5/6 点达标，但短声 ABR 在本题测试范围内没有可重复响应。发射与脑干反应观察的环节不同，需要解释这种分离。',
    interpret: {
      options: [
        '发射保留与 ABR 未检出并存，需交叉核查',
        '发射通过就能确认听神经功能正常',
        '仅凭这两份记录已能确定病变位置',
      ],
      answer: 0,
      reason: '这组线索值得进一步核查听觉神经同步性。有限声级、记录条件及技术伪迹也需考虑。',
    },
    plan: {
      options: [
        '忽略脑干反应，以发射为最终结论',
        '只按短声上限推算全部行为阈值',
        '复核刺激与电极，做极性和声路对照并评估言语',
      ],
      answer: 2,
      reason: '通过重复记录与对照排查技术因素，再结合行为检查和言语表现，保留尚未解释的环节。',
    },
  },
  {
    id: '07',
    title: '餐厅聚会',
    age: 37,
    history: '“安静时面对面聊天很轻松，到了餐厅，身边的人说话我常常跟不上。” 随附一份言语测听报告。',
    task: '结合双耳纯音听阈和言语测听结果，安静条件能否代表餐厅里的表现？',
    tone: 0,
    tymp: [0, 7],
    attenuation: [clear, clear],
    onset: [30, 30],
    start: 'speech',
    focus: 0,
    keys: ['tone', 'speech'],
    rationale:
      '两耳气导阈值均在 5–15 dB HL。安静时两耳在 70 dB HL 都认对 24/25 词，噪声中模型需要 +4 dB SNR 才达到 50%。两种条件提供了不同信息。',
    interpret: {
      options: [
        '安静识词率高就足以排除噪声下的困难',
        '安静时表现较好，仍需单独评价噪声下识别',
        '可直接从纯音听阈算出噪声阈值',
      ],
      answer: 1,
      reason:
        '安静识词与竞争声下识别的条件不同。+4 dB SNR 只是本例的模型参数，不能脱离匹配参考判断临床异常。',
    },
    plan: {
      options: [
        '保持材料与计分规则一致，复测不同信噪比下的表现',
        '将 10 dB HL 减去 4 dB SNR 作为听力损失',
        '只换用更长的安静词表推断餐厅表现',
      ],
      answer: 0,
      reason: '控制材料、背景声和计分方式后比较不同信噪比，结合真实场景中的主诉。两种分贝标度不能直接相减。',
    },
  },
];
