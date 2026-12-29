import { byId, pair, pad, pieces, type Text } from './catalog.ts';
import { additions, devices, studies } from './archive.ts';

export type Moment = {
  key: string;
  id: string;
  halls: number[];
  year: number;
  until: number;
  date: Text;
  title: Text;
  observation: Text;
  region: string;
  people: string[];
  ref: string;
  href: string;
};
function event(
  key: string,
  hall: number,
  id: string,
  date: number | [number, number, string],
  place: string,
  who: string,
  title: string,
  observation: string,
  ref: string,
  href: string,
): Moment {
  const [year, until, label] = typeof date === 'number' ? [date, date, date + '|' + date] : date;
  return {
    key,
    id,
    halls: [hall],
    year,
    until,
    date: pair(label),
    title: pair(title),
    observation: pair(observation),
    region: place,
    people: who ? who.split('/') : [],
    ref,
    href,
  };
}
const publication = (id: string, i = 0) => byId(id).sources[i][2];
const pm = 'https://pubmed.ncbi.nlm.nih.gov/';
export const notes = [
  event(
    'jiahu',
    1,
    '01',
    [-7000, -5700, '约前 7000–前 5700 年|c. 7000–5700 BCE'],
    'CN',
    '',
    '贾湖聚落的年代|The settlement at Jiahu',
    '这个范围描述遗址的居住年代。墓葬出土骨笛把乐器与生活现场联系起来，不能把整段年代当作某一支笛的制作年。|The range dates occupation of the site. Flutes from burials link instruments to life here, without assigning a year of manufacture to any one flute.',
    'Zhang et al. (1999) · abstract',
    'https://www.nature.com/articles/43865',
  ),
  event(
    'zeng',
    11,
    '02',
    [-500, -401, '战国早期 · 约公元前 5 世纪|Early Warring States · c. 5th century BCE'],
    'CN',
    '',
    '钟上的文字|Writing on bronze',
    '钟铭留下关于标音和乐律的记录。找出铭文所属钟位，才能比较它与该钟的音高。|Inscriptions preserve pitch names and theory. Position identifies which bell to compare against each inscription.',
    '湖北省博物馆等 · §§ 2, 6.4',
    publication('02', 1),
  ),
  event(
    'corti',
    2,
    '05',
    1851,
    'IT',
    'Alfonso Corti',
    '精细结构进入彩色图版|A coloured plate of fine structure',
    'Corti 用展开的彩版呈现耳蜗结构。后来的图谱使用他的名字，不能据此把后人的全部标注都归给他。|Corti published a colour foldout of cochlear anatomy. Later naming does not assign all later labels to him.',
    'Historical review · Fig. 6',
    publication('05', 2),
  ),
  event(
    'foil',
    8,
    '15',
    1877,
    'US',
    'Thomas A. Edison',
    '先申请，后获准|Filing before grant',
    '12 月 24 日提交申请。对照次年 2 月 19 日的授权日期，两个时间点都不直接等于第一次试验。|The filing on 24 December and grant on 19 February the next year do not date the first trial.',
    'US 200521 A · application',
    publication('15'),
  ),
  event(
    'milan',
    9,
    '18',
    1880,
    'IT',
    '',
    '米兰会议的语言争论|A dispute in Milan',
    '会议代表争论聋校的教学语言。把教育者的主张和聋人自己留下的学习记录并读，谁在替谁作选择？|Delegates debated language in Deaf schools. Read the educators’ arguments beside Deaf learners’ own records. Who was choosing for whom?',
    'Gallaudet University Press · Language Attitudes, ch. 2',
    'https://ssl.gallaudet.edu/gupress/excerpts/LAADC.pdf#page=7',
  ),
  event(
    'chao',
    11,
    '04',
    1933,
    'CN',
    '赵元任 · Y. R. Chao',
    '字调和语调如何同在？|Tone and intonation',
    '赵元任在《中国字调跟语调》中研究汉语字调与句子语调的关系。比较的是相对音高的走向，不能把一个声调简化成一个固定频率。|Y. R. Chao studied how lexical tones and sentence intonation interact. A relative pitch contour cannot be reduced to a single fixed frequency.',
    'Chao (1933) · 4(2), 121–134',
    'https://www1.ihp.sinica.edu.tw/en/Publications/Bulletin/239/Article/1178',
  ),
  event(
    'spectrograph',
    8,
    '17',
    1946,
    'US',
    'W. Koenig/H. K. Dunn/L. Y. Lacy',
    '把声音写到纸上|Writing sound on paper',
    '贝尔实验室的装置把一段声音反复回放并逐带分析。每个时间点的频率分布终于可以停下来细看。|The Bell Laboratories instrument replayed a recording for band-by-band analysis. Frequency distributions could be inspected at individual times.',
    'Koenig, Dunn & Lacy (1946) · Fig. 7',
    'https://languagelog.ldc.upenn.edu/myl/Koenig1946.pdf#page=1',
  ),
  event(
    'audiometer',
    4,
    '11',
    1947,
    'US',
    'Georg von Békésy',
    '让判断留下轨迹|Recording a judgement',
    'Békésy 介绍自动记录的测听装置。反复变化的方向与幅度，使判断过程也留下了记录。|Békésy described a recording audiometer. Reversals and the size of the oscillations left a trace of the judgement itself.',
    'Békésy (1947) · A new audiometer',
    'https://doi.org/10.3109/00016484709123756',
  ),
  event(
    'gold',
    6,
    '12',
    1948,
    'GB',
    'Thomas Gold',
    '耳蜗只接受能量吗？|Is the cochlea only passive?',
    'Gold 质疑仅靠入射声能的被动解释，讨论补偿损失的可能性。理论要求和测量到的响应需要分开。|Gold questioned a purely passive account and considered compensation for losses. A theoretical requirement differs from a measured response.',
    'Gold (1948) · 492–498',
    'https://www.jstor.org/stable/82559',
  ),
  event(
    'jeffress',
    7,
    '14',
    1948,
    'US',
    'Lloyd Jeffress',
    '用位置表示时差|Representing delay by place',
    'Jeffress 提出定位的地方理论。设想两个信号经过不同延迟后在某处同时到达，时差就能转化为位置。它是模型，不能据此推定人脑精确布线。|Jeffress proposed a place theory. Coincidence after unequal delays could map timing onto position. The model alone cannot specify human wiring.',
    'Jeffress (1948) · A place theory of sound localization',
    pm + '18904764/',
  ),
  event(
    'underwater',
    11,
    '02',
    [1956, 1956, '1956 年末起|From late 1956'],
    'CN',
    '汪德昭 · Wang Dezhao',
    '离开空气的测量|Measurement under water',
    '汪德昭于 1956 年末回国，此后参与组织水声研究。水中传播和测量面临不同的介质条件。水声研究提供介质对照，不能直接当作人的听觉实验。|Wang returned to China in late 1956 and subsequently organised research into underwater acoustics. The medium offers a comparison, not a human hearing experiment.',
    '中国科学院声学研究所 · 汪德昭',
    'https://ioa.cas.cn/rcdw/yszj/202112/t20211217_6312527.html',
  ),
  event(
    'maa',
    11,
    '07',
    1959,
    'CN',
    '马大猷 · Ma Dayou',
    '从振动到万人礼堂|From modes to an auditorium',
    '马大猷负责北京人民大会堂的音质设计。把问题从会振动的板移到大厅，听众位置和反射路径也必须考虑。|Ma Dayou was responsible for acoustic design at Beijing’s Great Hall of the People. In a hall, listener position and reflection paths join the problem of vibration.',
    '中国科学院声学研究所 · 马大猷',
    'https://ioa.cas.cn/rcdw/yszj/202112/t20211217_6312526.html',
  ),
  event(
    'kemp',
    6,
    '12',
    1978,
    'GB',
    'David Kemp',
    '耳道里迟来的声响|A delayed ear-canal response',
    'Kemp 平均多次声脉冲响应，观察到缓慢衰减的成分。他讨论其耳蜗来源，观测点仍在耳道。|Kemp averaged impulse responses and found a slowly decaying component. He proposed a cochlear origin for a signal measured in the ear canal.',
    'Kemp (1978) · abstract',
    pm + '744838/',
  ),
  event(
    'ohc',
    6,
    '12',
    1985,
    'US',
    'W. E. Brownell',
    '单个细胞也能运动|Movement in isolated cells',
    'Brownell 等报告离体外毛细胞能双向改变长度。细胞尺度的证据与耳道声信号处在不同层次。|Brownell and colleagues reported length changes in isolated outer hair cells. A cell and an ear-canal recording represent different scales of evidence.',
    'Brownell et al. (1985) · abstract',
    pm + '3966153/',
  ),
  event(
    'comparison',
    10,
    '20',
    1985,
    'US',
    '',
    '陌生语句与读唇|Unfamiliar speech and lipreading',
    '研究报告区分了韵律辅助读唇与陌生句中认词。若更换材料和计分标准，所谓成功的含义也会改变。|An implant comparison distinguished prosodic help with lipreading from recognising words in unfamiliar sentences. Criteria alter the meaning of success.',
    'Cochlear implant comparisons (1985) · abstract',
    pm + '3878092/',
  ),
];
export const originalTimeline: Moment[] = [
  ...pieces
    .filter((p) => p.year !== 0)
    .map((p) => ({ ...p, key: 'entry-' + p.id, ref: p.sources[0][1], href: p.sources[0][2] })),
  ...notes,
].sort((a, b) => a.year - b.year);
// Keep archaeological periods and object dates visible, outside the event count.
// The two readings of the 1961 Nobel Lecture share one event.
export const backgroundKeys = new Set([
  'jiahu',
  'zeng',
  'entry-03',
  'entry-07',
  'entry-10',
  'entry-19',
  'entry-13',
]);
export const timeline = [...originalTimeline, ...additions].sort((a, b) => a.year - b.year);
export const countedEvents = timeline.filter((m) => !backgroundKeys.has(m.key));
export const peopleNames = [...new Set([...pieces, ...notes, ...additions].flatMap((p) => p.people))].sort();
export const counts = [countedEvents.length, peopleNames.length, devices.length, studies.length] as const;
export const notePath = (m: Moment) => 'hall/' + pad(m.halls[0]) + '/#' + m.key;
