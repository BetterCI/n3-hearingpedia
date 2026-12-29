import { pad, pair, type Text } from './catalog.ts';
import { publications } from './publications.ts';
import { instruments } from './instruments.ts';

export const evidence: Record<string, Text> = {
  med: pair('Europe PMC 收录的原论文摘要与题录|Article abstract and citation via Europe PMC'),
  cross: pair('Crossref 收录的出版方摘要与题录|Publisher abstract and citation via Crossref'),
  bib: pair('书目与题名，仅定位文献|Bibliography and title only'),
  summary: pair('母站的原论文摘要查阅笔记|Hearingpedia notes on the published abstract'),
  note: pair('母站的原文章节、图表或书页查阅笔记|Hearingpedia notes on selected pages or figures'),
  official: pair('机构记录，核对决定或授奖项目|Institutional decision or award record'),
  campus: pair('校史博物馆，按年份定位段落|University museum history, paragraph by year'),
  catalogue: pair('大学历史仪器目录，查设计沿革|University catalogue, history of design'),
};
export const kinds: Record<string, Text> = {
  paper: pair('论文发表|Paper published'),
  book: pair('图书出版|Book published'),
  standard: pair('标准发布|Standard issued'),
  approval: pair('审批决定|Approval'),
  prize: pair('授奖|Award'),
  school: pair('教育与社群|Education and community'),
  design: pair('仪器史|Instrument history'),
};
function unpack(str: string) {
  const [a, b, c, d, ...extra] = str.split('|');
  if (!a || !b || !c || !d || extra.length) throw Error('Invalid bilingual archive record: ' + a);
  return { title: pair(a + '|' + b), observation: pair(c + '|' + d) };
}

export const devices = instruments
  .map(([key, hall, referenceYear, version, label, href]) => ({
    key: 'device-' + key,
    hall,
    referenceYear,
    version,
    href,
    ...unpack(label),
    collection: key.startsWith('k-')
      ? 'Kenyon College · Early Apparatus'
      : key.startsWith('a-')
        ? 'The Hearing Aid Museum'
        : '梁之安等 · 声学技术 5(1)',
  }))
  .sort((a, b) => a.referenceYear - b.referenceYear);
export const deviceMap = new Map(devices.map((d) => [d.key, d]));
const campus = 'https://gallaudet.edu/museum/history/';
const civic: typeof publications = [
  [
    'kendall-site',
    9,
    1856,
    'US',
    'school',
    'Amos Kendall',
    '华盛顿的校地|Land for a school in Washington|Kendall 捐出两英亩土地，为聋生和盲生提供学校与住宿用地。|Kendall donated two acres for schooling and housing deaf and blind students.',
    '',
    'National Deaf Life Museum',
    'History · Gallaudet University',
    '1856 · Kendall',
    campus,
    '',
    'campus',
    '',
  ],
  [
    'columbia-degrees',
    9,
    1864,
    'US',
    'school',
    'Edward Miner Gallaudet',
    '学位授予权|Authority to confer degrees|美国国会授权学校授予大学学位。Edward Miner Gallaudet 成为校长，他与父亲 Thomas 是两位教育者。|Congress authorised college degrees. Edward Miner Gallaudet became president. His father Thomas was a different educator.',
    '',
    'National Deaf Life Museum',
    'History · Gallaudet University',
    '1864 · college degrees',
    campus,
    '',
    'campus',
    '',
  ],
  [
    'commencement',
    9,
    1869,
    'US',
    'school',
    'Edward Miner Gallaudet',
    '三张毕业文凭|Three diplomas|六月，Edward Miner Gallaudet 主持学校首届毕业典礼，三位毕业生领取文凭。|In June, Edward Miner Gallaudet presided at the first commencement, where three graduates received diplomas.',
    '',
    'National Deaf Life Museum',
    'History · Gallaudet University',
    '1869 · commencement',
    campus,
    '',
    'campus',
    '',
  ],
  [
    'model-school',
    9,
    1969,
    'US',
    'school',
    'Leonard Elstad',
    '示范中学的设立|A model secondary school|校长 Elstad 参与签署协议，授权在校园内设立并运营聋人示范中学。|President Elstad co-signed the agreement authorising a model secondary school for deaf students on campus.',
    '',
    'National Deaf Life Museum',
    'History · Gallaudet University',
    '1969 · MSSD',
    campus,
    '',
    'campus',
    '',
  ],
  [
    'university-status',
    9,
    1986,
    'US',
    'school',
    '',
    '大学地位|University status|十月，美国国会通过法案，授予加劳德特大学地位。|An act of Congress granted Gallaudet university status in October.',
    '',
    'National Deaf Life Museum',
    'History · Gallaudet University',
    '1986 · university status',
    campus,
    '',
    'campus',
    '',
  ],
  [
    'deaf-president-now',
    9,
    1988,
    'US',
    'school',
    'I. King Jordan/Philip Bravin',
    '由谁领导大学|Who should lead the university?|三月，聋人校长运动促成 Jordan 出任校长、Bravin 出任董事会主席。两人分别成为该校相应职位的首位聋人任职者。|In March, Deaf President Now led to the appointments of Jordan and Bravin as Gallaudet’s first deaf president and first deaf board chair respectively.',
    '',
    'National Deaf Life Museum',
    'History · Gallaudet University',
    '1988 · Deaf President Now',
    campus,
    '',
    'campus',
    '',
  ],
];
const designs: typeof publications = (
  [
    [
      'siren',
      1819,
      'Charles Cagniard de la Tour',
      '把气流切成脉冲|Dividing airflow into pulses|德拉图描述用周期性气流来测定声音频率的气动笛。|De la Tour described a siren using periodic air puffs to determine sound frequency.',
    ],
    [
      'kaleidophone',
      1827,
      'Charles Wheatstone',
      '用光点描画振动|Vibration traced by a glint|惠斯通发表振动杆的说明，细杆的运动可以用反射光点来追踪。|Wheatstone published an account of tracking rod vibration with a reflected point of light.',
    ],
    [
      'lissajous-figures',
      1857,
      'Jules Antoine Lissajous',
      '两种振动交织在一束光里|Two vibrations in one beam|利萨如用光学装置演示两个相互垂直的振动形成的图形。|Lissajous demonstrated the figures formed by combining perpendicular oscillations optically.',
    ],
    [
      'manometric',
      1862,
      'Rudolph Koenig',
      '让火焰随声音跳动|A flame that follows sound|Koenig 发展了测压火焰装置，让观察者比较不同声音的波形。|Koenig developed a manometric flame instrument for comparing sound waveforms.',
    ],
  ] as const
).map(([key, year, name, story]) => {
  const d = deviceMap.get('device-k-' + key)!;
  return [
    'design-' + key,
    d.hall,
    year,
    'XX',
    'design',
    name,
    story,
    '',
    d.collection,
    d.title[1],
    d.version,
    d.href,
    '',
    'catalogue',
    '',
  ];
});
export const additions = [...publications, ...civic, ...designs]
  .map(
    ([
      slug,
      hall,
      year,
      region,
      kind,
      names,
      label,
      study,
      authors,
      original,
      locator,
      href,
      doi,
      access,
      pmid,
    ]) => {
      const until = slug === 'blauert-median' ? 1970 : year;
      const date = year === until ? String(year) : year + '–' + until;
      const experiment = study ? unpack(study) : undefined;
      return {
        key: 'record-' + slug,
        halls: [hall],
        year,
        until,
        date: pair(date + '|' + date),
        region,
        kind,
        people: names ? names.split('/') : [],
        ...unpack(label),
        authors,
        original,
        locator,
        href,
        doi,
        access,
        pmid,
        experiment: experiment
          ? { key: 'study-' + slug, method: experiment.title, limit: experiment.observation }
          : undefined,
        associatedDevice: kind === 'design' ? 'device-k-' + slug.slice(7) : undefined,
      };
    },
  )
  .sort((a, b) => a.year - b.year);
export type Addition = (typeof additions)[number];
export const studies = additions.filter(
  (a): a is Addition & { experiment: NonNullable<Addition['experiment']> } => !!a.experiment,
);
export const recordPath = (item: Addition) => 'hall/' + pad(item.halls[0]) + '/#' + item.key;
export const personId = (name: string) =>
  'person-' +
  name
    .split(' · ')
    .at(-1)!
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-$/, '');
export const studyPath = (key: string) => 'workshop/#' + key;
export const labels = [
  pair('事件|Events'),
  pair('重点展品|Key exhibits'),
  pair('仪器档案|Instruments'),
  pair('经典实验|Experiments'),
];

export const labPath = (key: string) => 'lab/' + key.replace(/^study-/, '');
