import { modelPath } from '../../lib/history-instruments/models.ts';
import { studies, devices, labPath } from './archive.ts';
import { pieces, pair, pad } from './catalog.ts';
export type Lang = 0 | 1;
export const halls = [
  [
    '声音初醒|Awakening to sound',
    '史前时代与古代文明|Early instruments and civilisations',
    '一孔之差，一击之别。把贾湖的钻孔与随州的铭文并读，想想哪种证据能告诉我们声音怎样发出，哪种能告诉我们人们怎样称呼它。|Compare the holes at Jiahu with the inscriptions at Suizhou. Which evidence tells us how sound was made, and which tells us what people called it?',
  ],
  [
    '耳朵里的宇宙|A universe within',
    '听觉器官的发现|Discovering the ear',
    '刀能分开骨头，显微镜能分开相邻的细胞。把解剖图放到一起时，先找比例与方向，再问观察者在标本上看见了什么。|A blade separates bones, a microscope resolves neighbouring cells. Check orientation and scale before asking what the observer could see.',
  ],
  [
    '看不见的波|Invisible waves',
    '经典声学的诞生|Classical acoustics',
    '一根弦让振动有了长度，一把沙让振动有了轮廓。沿着固体、空气和空腔走一圈，寻找振动从哪里传到哪里。|A string gives vibration a length. Sand gives it a contour. Follow the path from solids through air and into cavities.',
  ],
  [
    '感觉可以测量吗|Measuring sensation',
    '心理物理学的诞生|Psychophysics',
    '砝码有重量，感觉却没有刻度。把自己放在受试者和记录者两个位置，看看一行正误记录能说明多少。|A mass comes with a weight. Sensation comes without a scale. Try both sides of a psychophysical ledger.',
  ],
  [
    '音高之争|The pitch dispute',
    '人类如何听见频率|Hearing frequency',
    '发声轮给出重复的时间，共鸣器揭示频谱的成分。先预测同一个声音在两台仪器上会留下怎样的证据。|A siren marks repeating intervals. A resonator reveals components. Predict what each device can tell us about the same sound.',
  ],
  [
    '耳蜗中的行波|Waves in the cochlea',
    '从机械振动到神经编码|From motion to coding',
    '银粒在显微镜下移动，皮肤上有一小段感到振动。先辨认这两次观察分别发生在哪里，再考虑它们能否支持同一解释。|Silver grains move under a microscope. A small patch of skin feels movement. Locate each observation before deciding whether they support one explanation.',
  ],
  [
    '两只耳朵，一个世界|Two ears, one world',
    '双耳与空间听觉|Spatial hearing',
    '头部略微偏转，左右耳接收到的强度和时刻可能同时改变。在两条独立声路中一次只改变一个条件。|Turn the head and level and arrival time may both change. Use separate paths to vary one at a time.',
  ],
  [
    '人类如何听懂语言|Understanding speech',
    '言语感知研究|Speech perception',
    '从在金属箔上留下压痕，到在图纸上改动一个笔画。记录、分析和重新合成让研究者能够单独追问一条语音线索。|From an impression in foil to a painted stroke, recording and synthesis gave researchers control over individual speech cues.',
  ],
  [
    '寂静中的人生|Lives and languages',
    '耳聋、教育与社会文明|Deaf education and society',
    '从聋人教师自己的练习页出发，沿着一段跨洋旅程进入课堂。把语言选择、教与学的角色交还给当事人。|Begin with a Deaf teacher’s own practice pages. Cross an ocean to a classroom and trace who chose a language and who taught whom.',
  ],
  [
    '重新听见|Hearing anew',
    '助听器与人工耳蜗|Aids and implants',
    '谁携带电池，谁在比较声音，谁决定用什么任务评价装置？沿着器物和参与者的记录，分别追踪放大与编码。|Who carries the battery? Who evaluates the sound? Follow amplification and coding through objects and participant records.',
  ],
  [
    '东方之声|Voices of China',
    '中国听觉科学与声学史|Acoustic knowledge in China',
    '从孔位的实测，到钟铭里的音名，再到律书里的计算。把考古对象、文字记录和数理关系放在同一张桌上，辨认各自能回答的问题。|Compare measured holes, named notes on bronze and a written calculation. What can each tell us about the organisation of sound?',
  ],
].map((row, i) => ({
  id: pad(i + 1),
  title: pair(row[0]),
  sub: pair(row[1]),
  story: pair(row[2]),
  items: pieces.filter((p) => p.halls.includes(i + 1)),
}));
export const events = pieces.filter((p) => p.id !== '08').sort((a, b) => a.year - b.year);

export { reviewNotice } from './notice.ts';
export const special = [
  ['timeline', '时间长廊|Timeline'],
  ['debates', '争论馆|Debates'],
  ['workshop', '仪器工坊|Workshop'],
  ['passport', '参观护照|Passport'],
].map(([slug, name]) => ({ slug, name: pair(name) }));
export const routes = [
  ['highlights', '十五分钟精选|15-minute highlights', '15', '13 10 02'],
  ['years', '按年代参观|In chronological order', '60', events.map((x) => x.id).join(' ')],
  ['scientist', '跟随 Békésy|Follow Békésy', '10', '12 13'],
  ['try', '亲手做经典实验|Try classic experiments', '25', '03 07 09 11 14'],
  ['find', '寻找一件仪器|Find an instrument', '20', '08 10 15 16 19'],
  ['all', '完整参观|Complete visit', '90', '01 02 05 03 06 07 08 11 09 10 12 13 14 15 16 17 18 19 20 04'],
].map(([slug, label, min, order]) => ({ slug, label: pair(label), min, order: order.split(' ') }));
export const debates = [
  [
    '09',
    '音高属于间隔还是分量？|Intervals or components?',
    'Seebeck 把交替孔列的听感联系到成对脉冲的周期。|Seebeck linked pitch to the period of a pair of pulses.',
    'Ohm 指出，要看波形里是否已有对应的频率分量。|Ohm asked whether a component at that frequency was already present.',
    '时间结构和频谱可以同时改变。只报告孔数足以区分两种解释吗？|Timing and spectrum can both change. Can hole count settle the issue?',
    'Seebeck / Ohm · Figs. 2–3',
    'https://milbert.com/Files/articles/PerceptionPitch.pdf#page=2',
  ],
  [
    '12',
    '被动的耳蜗够用吗？|Is passive motion enough?',
    '观察机械行波能定位振幅峰，但不能单独确定能量来自哪里。|Travelling waves locate a peak without identifying the source of energy.',
    'Gold 在 1948 年追问被动装置能否提供所需选择性。Kemp 在 1978 年记录到刺激后的耳道响应。|Gold questioned passive selectivity in 1948. In 1978 Kemp recorded ear-canal responses following stimulation.',
    '耳道里的声信号与膜的位移是不同观测量。哪一步还需实验？|Ear-canal sound and membrane displacement are distinct measurements. What still needs testing?',
    'Gold (1948) pp. 492–498',
    'https://www.jstor.org/stable/82559',
    'Kemp (1978) · abstract',
    'https://pubmed.ncbi.nlm.nih.gov/744838/',
  ],
  [
    '17',
    '听者辨认的是哪种线索？|What does a listener identify?',
    '改变爆破噪声的位置可以研究声学信息对判断的作用。|Moving a burst probes how acoustic cues affect a judgement.',
    'Liberman 与 Mattingly 在 1985 年的理论把感知对象联系到发音动作。|Liberman and Mattingly’s 1985 account instead proposes intended articulatory gestures as objects of perception.',
    '改变图案可改变反应，但能否据此认定听者采用的内部表征？|Does a change in response identify the representation used?',
    'Liberman & Mattingly (1985) pp. 1–36',
    'https://www.sciencedirect.com/science/article/pii/0010027785900216',
  ],
  [
    '20',
    '人工耳蜗怎样才算有效？|What counts as success?',
    '利用韵律帮助读唇与听懂陌生语句是两种任务。1985 年一项比较指出，既有病例报告与本组成绩并不完全一致。|Supporting lipreading differs from understanding unfamiliar speech. A 1985 comparison found results that differed from other case reports.',
    '1991 年同一批使用者比较不同处理器，改变了可回答的问题。|A 1991 within-user comparison asked a different question about processing.',
    '先核对样本、材料是否熟悉和复听次数，再比较分数。|Check selection, familiarity and repeated presentations before comparing scores.',
    'Cochlear implant comparisons (1985) · abstract',
    'https://pubmed.ncbi.nlm.nih.gov/3878092/',
  ],
];
export const future = [
  [
    '2150',
    '可以选择的听觉|Hearing by choice',
    '如果每个人都能过滤街声，我们还共享一个街角吗？|If everyone filters the street, is it still a shared corner?',
    '假设听者可以独立选择声源。录音已分开，真实街角的重叠声音未必能这样分离。|Assume sources can be selected independently. These recordings are separate. Real mixtures may not separate cleanly.',
    '听树梢|Hear the trees',
    '只听人群|Hear the crowd',
    '街边的树响了。招呼声从注意中退去。|Leaves move. A greeting slips away.',
    '谈话清晰了，树梢传来的天气变化消失了。|Conversation comes forward. The wind no longer warns of changing weather.',
  ],
  [
    '2300',
    '超越耳蜗|Beyond the cochlea',
    '体验是否一定需要耳蜗？|Does experience require a cochlea?',
    '假设同一条节律可以送达不同接口。可比较信息顺序，主观听感仍未知。|Suppose a rhythm can reach different interfaces. Order can be compared, subjective experience cannot be assumed.',
    '空气与机械结构|Air and mechanics',
    '假想接口|Imaginary interface',
    '三次敲击 → 空气压力 → 机械运动 → 感觉转换。|Three taps → pressure → mechanical motion → sensory transduction.',
    '三次敲击 → 事件码 10101 → 假想神经接口 → 体验未知。|Three taps → event code 10101 → hypothetical neural interface → experience unknown.',
  ],
  [
    '2500',
    '跨越物种的交流|Across species',
    '找到了重复，就算听懂了吗？|Does repetition imply understanding?',
    '设想可放慢鸟鸣、鲸声或海豚的脉冲。信号可探测，语义没有词典。以下翻译完全虚构。|Imagine slowing birdsong, whale calls or dolphin pulses. Detectability gives no dictionary. All translations are fiction.',
    '只读模式|Read the pattern',
    '猜测含义|Guess a meaning',
    'A B B · A B B。两组次序相同，情境未知。|A B B · A B B. Order repeats, context unknown.',
    '“跟我来”与“不要靠近”都能配上这个图案。还需要行为证据。|“Follow me” and “stay away” both fit. Behavioural evidence is missing.',
  ],
  [
    '3000',
    '没有声音的语言|A language without sound',
    '分享了概念之后，人还会唱歌吗？|After sharing a concept, would we still sing?',
    '假设人能直接传递部分意图，仍无法保证两个个体经历相同的情绪。|Suppose some intentions can be transmitted. Shared feelings remain uncertain.',
    '无声的晚餐|A silent supper',
    '有声的问候|A spoken greeting',
    '家人交换了回家的路线，晚餐中谁也没有开口。|A route home passes between family members. The table stays silent.',
    '路线已经传到，门口的人仍然喊了一声名字。|The directions arrived. Someone at the door calls a name anyway.',
  ],
  [
    '∞',
    '宇宙中的听觉|Listening across worlds',
    '另一种生命会把什么振动当成消息？|Which vibrations would another life form call a message?',
    '比较均匀、静止、无损介质中的理想波。声速是假设值，未模拟真实行星。|Compare ideal waves in homogeneous, still, lossless media. Speeds are assumptions, not planetary data.',
    '气体|Gas',
    '液体|Liquid',
    '假设 340 m/s，100 Hz 的波长 3.4 m。|At 340 m/s a 100 Hz wave spans 3.4 m.',
    '假设 1500 m/s，同频波长 15 m。真空中的数据声化需要另作映射。|At 1500 m/s it spans 15 m. Sonifying vacuum data would require a separate mapping.',
  ],
].map(([year, ...row], i) => ({ id: pad(i + 1), year, text: row.map(pair) }));
export const recordings = [
  [
    'leaves',
    '风吹树叶|Wind through trees',
    '瑞典松林里的风由远及近。|Wind swells in a Swedish pine forest.',
    'W.carter',
    'Wind_in_Swedish_pine_forest_at_25_mps.ogg',
    'by-sa/4.0',
  ],
  [
    'rain',
    '雨落屋檐|Rain at the eaves',
    '连续的雨声。屋檐是场景想象。|A continuous wash of rain. The roof is imagined.',
    'ジダネ',
    'Rain.ogg',
    'PD',
  ],
  [
    'laugh',
    '婴儿的笑声|A baby laughing',
    '几声短促的笑，随后安静。|A few quick giggles, then quiet.',
    'reinsamba',
    'Baby_Laugh.ogg',
    'by/3.0',
  ],
  [
    'call',
    '母亲的呼唤|A mother calling',
    '“孩子，回来。”由两个普通话词语拼接，母亲是虚构角色。|“Child, come back.” Two Mandarin words spliced together. The mother is an imagined role.',
    'Audio-CMN (2015) · Yue Tan, Nicolas Vion, Hugo Pierre Lopez',
    'https://github.com/hugolpz/audio-cmn/tree/master/64k/hsk',
    'by-sa/4.0',
  ],
  [
    'cafe',
    '朋友的交谈|Friends talking',
    '咖啡馆里交叠的人声。人物关系为想象。|Café chatter overlaps. Relationships are imagined.',
    'Marble Toast',
    'Cafe_ambiance.ogg',
    'CC0',
  ],
  [
    'steps',
    '远处的脚步|Distant footsteps',
    '水泥地上的两声轻响，距离为想象。|Two soft steps on concrete. Distance is imagined.',
    'Pwaivers',
    'Concrete_Steps_2.ogg',
    'by-sa/3.0',
  ],
].map(([id, title, caption, author, file, licence]) => ({
  id,
  title: pair(title),
  caption: pair(caption),
  author,
  file,
  licence,
  link: file.startsWith('https') ? file : 'https://commons.wikimedia.org/wiki/File:' + file,
  rights:
    licence === 'PD'
      ? 'https://creativecommons.org/publicdomain/mark/1.0/'
      : licence === 'CC0'
        ? 'https://creativecommons.org/publicdomain/zero/1.0/'
        : 'https://creativecommons.org/licenses/' + licence + '/',
}));
export const paths = [
  '',
  'galleries',
  'century',
  'future',
  'routes',
  ...special.map((p) => p.slug),
  ...halls.map((h) => 'hall/' + h.id),
  ...pieces.map((p) => 'exhibit/' + p.id),
  ...devices.map((d) => modelPath(d.key)),
  ...studies.map((m) => labPath(m.experiment.key)),
];
export const suffix = (lang: Lang, section = '') =>
  ['history', lang ? 'en' : '', section].filter(Boolean).join('/');
export const museumPaths = ([0, 1] as const).flatMap((lang) => paths.map((section) => suffix(lang, section)));
