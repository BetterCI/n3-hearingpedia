import listeningFilms from './listening-films.json' with { type: 'json' };

// The first fourteen films have individual Astro components, in publication order.
const originals = [
  ['auditory-scene-analysis', '林间的六秒'],
  ['auditory-attention', '一张餐桌，两段对话'],
  ['masking', '消失的那个词'],
  ['listening-effort', '两张照片'],
  ['spatial-hearing', '第三张照片'],
  ['room-acoustics', '听见房间'],
  ['speech-intelligibility', '画面之外'],
  ['auditory-illusion', '雨中长音'],
  ['timbre-perception', '一根弦，两种声音'],
  ['pitch-perception', '消失的基频'],
  ['music-perception', '还是那段旋律'],
  ['comparative-hearing', '黑暗中的猎手'],
  ['otoacoustic-emissions', '耳朵也会发出声音'],
  ['auditory-brainstem-response', '声音之后的十毫秒'],
];

export const filmCatalog = [
  ...originals.map(([slug, title], index) => ({ slug, title, concept: slug, episode: index + 1 })),
  ...listeningFilms.map(({ slug, title, concept, episode }) => ({ slug, title, concept, episode })),
];

// Length of the published cut in seconds. Only episodes 13 and 14 exceed 90 s.
export function filmSeconds(slug: string) {
  if (slug === 'otoacoustic-emissions') return 110;
  if (slug === 'auditory-brainstem-response') return 120;
  return 90;
}

export function filmAnchor(film: { slug: string; concept: string }) {
  return film.slug === film.concept ? 'film' : 'film-' + film.slug;
}
