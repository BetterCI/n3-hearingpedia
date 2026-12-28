import type { ID, Bi } from './catalog.ts';

// These are related readings. The discovery and its attribution are in guide.ts.
const profile = (slug: string, zh: string, en: string) => ({ slug, topic: [zh, en] as Bi });
const harmonics = profile('hermann-von-helmholtz', '分音与音色', 'Partials and timbre');
const grouping = profile('albert-bregman', '听觉分组', 'Auditory grouping');
const binaural = profile('lloyd-jeffress', '双耳时间线索', 'Binaural timing');
const location = profile('jens-blauert', '空间听觉', 'Spatial hearing');
const speech = profile('james-l-flanagan', '语音生成与感知', 'Speech production and perception');
const prosody = profile('zhao-yuanren', '字调与语调', 'Tone and intonation');
export const profiles = {
  shepard: harmonics,
  risset: harmonics,
  tritone: prosody,
  continuity: grouping,
  restoration: speech,
  residue: profile('bertrand-delgutte', '音高编码', 'Pitch coding'),
  stream: grouping,
  octave: grouping,
  scale: grouping,
  huggins: binaural,
  beats: binaural,
  bmld: profile('li-liang', '空间去掩蔽', 'Spatial unmasking'),
  mcgurk: profile('wu-zongji', '协同发音', 'Coarticulation'),
  vent: location,
  bounce: grouping,
  phantom: grouping,
  song: prosody,
  verbal: speech,
  sine: profile('james-l-flanagan', '共振峰辨别', 'Formant discrimination'),
  precedence: location,
  pan: location,
  salt: location,
  motion: location,
} satisfies Record<ID, ReturnType<typeof profile>>;
