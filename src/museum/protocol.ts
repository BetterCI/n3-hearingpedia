import { collection, speechIDs, type ID, type Bi } from './catalog.ts';
import { material, type Language } from './media.ts';
import { stimulusParameter } from './sound.ts';
import { random } from '../lib/studio/core.ts';

export const protocol = 'N3-AV-2.1';
export type Scope = 'all' | 'speech' | 'av' | ID;
export type Config = {
  scope: Scope;
  language: Language | 'both';
  list: number;
  seed: number;
  paired: boolean;
  extras: { code: string; language: Language }[];
};
export type Trial = {
  id: ID;
  language: Language;
  alternate: boolean;
  mode: number;
  code: string;
  parameter: number | null;
  block: number;
};
const item = (control: number, zh: string, en: string, metric: string) => ({
  control,
  prompt: [zh, en] as Bi,
  metric,
});
export const tasks = {
  shepard: item(
    1,
    '音高怎样变化？请描述最后几步。',
    'How did pitch change over the last steps?',
    'direction / wrap',
  ),
  risset: item(1, '沿着声音描出它的路径。', 'Describe the path of the sound.', 'direction / break'),
  tritone: item(
    1,
    '第二声比第一声高、低，还是一样？',
    'Was the second sound higher, lower or the same?',
    'higher / lower / same',
  ),
  continuity: item(
    1,
    '描述细音的时间变化。',
    'Describe the thin sound over time.',
    'continuous / interrupted',
  ),
  restoration: item(
    1,
    '写下原话。哪些音是听清的，哪些是推测的？',
    'Transcribe the speech. What was heard clearly and what was inferred?',
    'transcription / heard vs inferred',
  ),
  residue: item(1, '比较每组两声的音高。', 'Compare the two pitches in each pair.', 'same / different'),
  stream: item(
    1,
    '敲出你听到的节奏，并描述听法。',
    'Tap out the rhythm and describe what you hear.',
    'one / two streams / switching',
  ),
  octave: item(
    1,
    '分别描述音高和位置的顺序。',
    'Describe pitch order and location order separately.',
    'pitch × location',
  ),
  scale: item(1, '请描述每一侧的旋律。', 'Describe the melody on each side.', 'pitch grouping / side'),
  huggins: item(
    1,
    '描述噪声里听到的内容。',
    'Describe what you hear in the noise.',
    'pitch present / absent',
  ),
  beats: item(
    2,
    '声音是否稳定？用自己的话描述。',
    'Is the sound steady? Describe it in your own words.',
    'steady / fluctuation',
  ),
  bmld: item(
    1,
    '背景里有几次短声？没有可填 0。',
    'How many brief sounds were there? Zero is fine.',
    'count 0–3 or other',
  ),
  mcgurk: item(
    1,
    '看向中央。按顺序写出感知的音节，无声时可写看到的口型。',
    'Look at the centre. Report each syllable in order. If silent, describe the mouth.',
    'verbatim per token / modality',
  ),
  vent: item(
    1,
    '注视中央，声音来自什么位置？',
    'Fixate the centre. Where was the sound?',
    'left / centre / right',
  ),
  bounce: item(1, '请描述两个圆点的轨迹。', 'Describe the paths of the two dots.', 'pass / bounce / other'),
  phantom: item(
    1,
    '按顺序写下听到的声音或词。',
    'List sounds or words in the order heard.',
    'new forms / spatial grouping',
  ),
  song: item(
    2,
    '描述最初和最后听到的声音。',
    'Describe the sound at the start and at the end.',
    'speech–song ratings / change',
  ),
  verbal: item(
    2,
    '依次写下听到的读音。',
    'Write down the pronunciations in order.',
    'new forms vs meaning only',
  ),
  sine: item(
    2,
    '写下最后一段的内容。没有听懂也可以描述声音。',
    'Report the last segment. If unclear, describe the sound.',
    'uncued or cued transcript',
  ),
  precedence: item(
    2,
    '每组有几声？第一声在哪里？',
    'How many sounds per group? Where was the first?',
    'count / leading side',
  ),
  pan: item(
    1,
    '声音在什么位置？有多少个声源？',
    'Where was the sound? How many sources?',
    'location / count',
  ),
  salt: item(
    2,
    '描述每组声音的位置和次序。',
    'Describe the locations and sequence in each group.',
    'number of locations / order',
  ),
  motion: item(1, '最后一个短声停在哪里？', 'Where was the final short sound?', 'probe location / direction'),
} satisfies Record<ID, ReturnType<typeof item>>;

export const isLanguage = (id: ID) => speechIDs.includes(id) || id === 'mcgurk';
export const byID = (id: ID) => collection.find((e) => e.id === id)!;
export function schedule(c: Config) {
  const rng = random(c.seed);
  function shuffle<T>(arr: T[]) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  let ordinal = 0;
  const groups: Trial[][] = [];
  const selected = collection.filter(
    (e) =>
      c.scope === 'all' ||
      (c.scope === 'speech' && speechIDs.includes(e.id)) ||
      (c.scope === 'av' && e.id === 'mcgurk') ||
      e.id === c.scope,
  );
  for (const e of selected) {
    const langs: Language[] =
      isLanguage(e.id) && c.language === 'both' ? ['zh', 'en'] : [c.language === 'en' ? 'en' : 'zh'];
    for (const language of langs) {
      const avStudy = e.id === 'mcgurk' && (c.scope === 'av' || c.scope === 'mcgurk');
      const sets = [{ alternate: false, code: material(e.id, language) || 'synth' }];
      if (avStudy) {
        if (language === 'zh') sets.push({ alternate: true, code: 'listening/pa' });
        for (const ext of c.extras)
          if (ext.language === language) sets.push({ code: 'local/' + ext.code, alternate: false });
      }
      for (const set of sets) {
        const j = ordinal++;
        // Consecutive list numbers rotate the first condition independently of the presentation seed.
        const seq = avStudy ? [0, 1, 3, 2] : [0, tasks[e.id].control];
        const shift = (c.list - 1 + j) % seq.length;
        // Williams design for AV. Each ordered pair occurs once across four lists.
        const modes = avStudy
          ? seq.map((value) => (value + shift) % 4)
          : seq.map((_, i) => seq[(i + shift) % seq.length]);
        (c.paired ? modes : modes.slice(0, 1)).forEach((mode, block) => {
          (groups[block] ??= []).push({
            id: e.id,
            language,
            mode,
            ...set,
            parameter: stimulusParameter(e.id, e.range[3], mode),
            block: block + 1,
          });
        });
      }
    }
  }
  const trials: Trial[] = [];
  for (const block of groups) {
    shuffle(block);
    while (block.length) {
      const previous = trials.at(-1);
      let idx = block.findIndex((t) => t.id !== previous?.id);
      if (idx < 0) idx = block.findIndex((t) => t.code !== previous?.code);
      trials.push(...block.splice(Math.max(idx, 0), 1));
    }
  }
  return trials;
}
export const headers = [
  'protocol',
  'session',
  'list',
  'seed',
  'scope',
  'design',
  'interface',
  'languages',
  'device',
  'proficiency',
  'experience',
  'trial',
  'block',
  'item',
  'source',
  'stim_language',
  'mode',
  'condition',
  'parameter',
  'unit',
  'route',
  'gain_pct',
  'rate_hz',
  'seconds',
  'attempts',
  'interruptions',
  'max_frame_gap_ms',
  'reply_ms',
  'status',
  'response',
  'confidence',
  'first_rating',
  'last_rating',
  'notes',
];
export type Row = Record<(typeof headers)[number], string | number>;
export function csv(rows: Row[], masked = false) {
  const fields = masked ? ['session', 'trial', 'response'] : headers;
  const escape = (x: string | number) => {
    let s = String(x);
    if (typeof x === 'string' && /^[\s\u0000-\u001f]*[=+@\-＝＋－＠]/u.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return (
    '\ufeff' +
    [fields.join(','), ...rows.map((r) => fields.map((h) => escape(r[h] ?? '')).join(','))].join('\r\n') +
    '\r\n'
  );
}
