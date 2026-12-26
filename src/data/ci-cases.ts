import { visits, type Visit } from './ci-visits.ts';
import type { CaseTask } from '../lib/case-session.ts';

export const ciCases = {
  id: 'virtual-ci-cases',
  title: '人工耳蜗综合病例库',
  intro: '跟进六位虚拟植入者，核对电极、神经反应、调机方案和言语识别记录。',
  readings: [
    { slug: 'cochlear-implant-programming-and-mapping', title: '人工耳蜗编程与调机', caseId: '06' },
    { slug: 'cochlear-implant', title: '人工耳蜗', caseId: '01' },
    { slug: 'electrically-stimulated-auditory-nerve-models', title: '电刺激听神经计算模型', caseId: '02' },
    { slug: 'auditory-brainstem-response', title: '听觉脑干反应', caseId: '03' },
    { slug: 'auditory-evoked-potential', title: '听觉诱发电位', caseId: '03' },
    { slug: 'channel-interaction', title: '通道相互作用', caseId: '04' },
    { slug: 'speech-intelligibility', title: '言语可懂度', caseId: '04' },
    { slug: 'cochlear-implant-coding-strategies', title: '人工耳蜗信号处理策略', caseId: '05' },
    { slug: 'dynamic-range', title: '动态范围', caseId: '06' },
    { slug: 'speech-audiometry', title: '言语测听', caseId: '06' },
  ],
} as const;
export const reports = {
  impedance: '电极阻抗',
  ecap: 'ECAP',
  soe: '空间扩散',
  eabr: 'eABR',
  map: '调机方案',
  speech: '言语识别',
} as const;
export type Test = keyof typeof reports;
export const tests = Object.keys(reports) as Test[];
export type Profile = CaseTask<Test> & Visit;
const tasks: CaseTask<Test>[] = [
  {
    id: '01',
    title: '两处提示',
    start: 'impedance',
    keys: ['impedance', 'map'],
    history: '首次读数中，E4 和 E9 都被仪器标记。随访记录还附有一份本次正在使用的方案 B。',
    task: '复测后，哪一处仍有提示？它在方案 B 中处于什么状态？',
    repeatPrompt: '请先在电极阻抗报告中复测阵列。',
    rationale: '阻抗报告显示两次读数，调机报告另行记录电极是否启用。两份报告一起才能核对状态。',
    interpret: {
      options: [
        '两处提示都已消失，所有电极均启用',
        'E4 回落并启用，E9 仍为低值且已停用',
        'E4 仍为高值，E9 复测后重新启用',
      ],
      answer: 1,
      reason: 'E4 从 24.6 降到 6.4 kΩ。E9 从 0.45 变为 0.52 kΩ，仍有提示。方案 B 原本就停用了 E9。',
    },
    plan: {
      options: [
        '并列保留初测、复测和方案状态，注明 E9 原因待核',
        '把 E4 和 E9 都登记为已确认的硬件故障',
        '只抄写复测值，删去初测记录',
      ],
      answer: 0,
      reason: '一次提示或一个开关状态都不能确定原因。报告应分开记录测量变化与已有配置。',
    },
  },
  {
    id: '02',
    title: '一个测点',
    start: 'ecap',
    keys: ['ecap', 'map'],
    history: '核对 E11 的随访单时，发现表中既有客观反应的最低检出级，又有调机记录中的 T 和 C。',
    task: '检查 E11 能否拟合 ECAP 阈值，以及该怎样填写方案中的 T。',
    rationale: 'ECAP 各级记录决定能否拟合。T 和 C 应从本次方案逐电极读取。',
    interpret: {
      options: [
        '最低检出级就是方案中的 T',
        '只有一个检出级，所以应把 T 记为零',
        '仅 90 级检出，无法拟合。方案 B 的 T 为 24',
      ],
      answer: 2,
      reason: 'E11 只有一个点通过检出判据。本练习的拟合至少需要三个点。方案 B 的 T 为 24，C 为 72。',
    },
    plan: {
      options: [
        '用最高测试级补齐缺失的拟合值',
        '分别记录检出级、拟合缺失和已有行为水平',
        '用其他电极的平均截距替代 E11 的 T',
      ],
      answer: 1,
      reason: '客观检出和行为水平回答不同问题。保留未估计状态，不把测点复制到调机参数。',
    },
  },
  {
    id: '03',
    title: '两种记录',
    start: 'ecap',
    keys: ['ecap', 'eabr'],
    history: 'E6 的耳蜗内记录未标出波峰。同次随访还保存了相同刺激级下的两条头皮记录。',
    task: '两个记录位置都没有可重复的反应吗？',
    rationale: '分别核对耳蜗内 ECAP 的检出表和头皮 eABR 的重复波形。阻抗本身不能代替这两份记录。',
    interpret: {
      options: [
        '本例 ECAP 未检出，eABR 的 eIII 和 eV 可重复',
        '两种记录都没有可重复的波峰',
        '头皮上的 eV 可当作耳蜗内的 P2',
      ],
      answer: 0,
      reason:
        '本例 ECAP 在所测范围内未通过判据。独立生成的 eABR 中，eIII 和 eV 的平均峰时分别为 2.30 和 4.32 ms。',
    },
    plan: {
      options: [
        '用 eV 峰时代填 ECAP 的 P2',
        '把两次记录合成一个听阈',
        '分开记录两项结果，复核各自的噪声与伪迹',
      ],
      answer: 2,
      reason: '记录部位、时间窗与判据各异。保留分项结果，也要把 SOE 缺少参考振幅和零扩散区分开。',
    },
  },
  {
    id: '04',
    title: '餐桌对话',
    start: 'speech',
    keys: ['speech', 'soe'],
    history: '安静时能跟上谈话，餐桌上常要别人再说一遍。记录里还有 E6 的空间掩蔽曲线。',
    task: '比较安静和 +5 dB SNR 的识词率，并判断能否把差异归因于 E6 的扩散宽度。',
    rationale: '言语报告提供同一声级下的两组成绩，SOE 描述一个探测电极的模拟空间重叠。',
    interpret: {
      options: [
        '半高全宽直接给出噪声下的识词率',
        '识词率下降了 50 个百分点，单条 SOE 曲线不能确定原因',
        '安静分数较高，可以替代噪声下的成绩',
      ],
      answer: 1,
      reason:
        '安静时答对 46/50，+5 dB SNR 时答对 21/50。E6 的半高全宽约 5.89 个电极间距，不能单凭这一值解释个体差异。',
    },
    plan: {
      options: [
        '只保留安静条件的成绩',
        '用 E6 的宽度估算其他信噪比的成绩',
        '分别记录各条件成绩，按相同条件和等长词表复核',
      ],
      answer: 2,
      reason: '比较随访结果时需要核对呈现声级、信噪比、使用设备和词表。不同任务的读数不能直接互换。',
    },
  },
  {
    id: '05',
    title: '少一个通道',
    start: 'map',
    keys: ['map', 'impedance'],
    history: '方案 B 中有一个电极未启用。交接时有人在记录旁写了“此处一定有阻抗提示，频带也空了一段”。',
    task: '核对 E7 的阻抗提示和方案 B 的频带覆盖情况。',
    rationale: '能否看到提示要查阻抗表。是否留下频带缺口要看启用状态与频率重分配。',
    interpret: {
      options: [
        'E7 停用，原频带一定留空',
        'E7 有持续低值，因此方案一定停用了它',
        'E7 无阻抗提示，剩余 11 个通道已重分配频带',
      ],
      answer: 2,
      reason: 'E7 在模拟阵列中没有阻抗提示。方案 B 关闭了 E7，并用其余 11 个通道重新覆盖 200–6000 Hz。',
    },
    plan: {
      options: [
        '核对分频边界与原方案备注，另查停用原因',
        '根据停用状态补写短路结论',
        '把频带覆盖完整解释为听感必然不变',
      ],
      answer: 0,
      reason: '频率覆盖完整仍可能伴随各通道的边界变化。停用原因在本例没有给出。',
    },
  },
  {
    id: '06',
    title: '两次随访',
    start: 'speech',
    keys: ['map', 'speech'],
    history: '上次使用方案 A，本次使用方案 B。有人拿上次噪声下的分数与本次安静成绩相比，认为调机后进步很大。',
    task: '核对 E10 动态范围和两次 +5 dB SNR 成绩，判断这个比较是否成立。',
    rationale: '调机记录给出两次 E10 的 T、C。言语结果只有按相同测试条件配对才适合直接描述差值。',
    interpret: {
      options: [
        'E10 范围从 55 缩至 24，同条件识词仅少答对 1 个',
        '两次安静识词相差 20 个词',
        'E10 范围变宽，足以证明调机改善了言语识别',
      ],
      answer: 0,
      reason:
        'E10 从 23–78 变为 34–58。+5 dB SNR 下从 21/50 变为 20/50。跨条件的大差异不能作为调机获益的依据。',
    },
    plan: {
      options: [
        '只比较两次最高成绩',
        '逐条件配对，保留分子、分母和测试条件',
        '由一个词的差别推断方案 B 有害',
      ],
      answer: 1,
      reason: '本例只能描述这些模拟记录。单个词的差异不足以支持对方案优劣的因果判断。',
    },
  },
];
export const profiles: Profile[] = tasks.map((task) => ({
  ...task,
  ...visits.find((v) => v.id === task.id)!,
}));
