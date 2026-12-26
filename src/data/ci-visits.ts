// Fixed teaching observations. Counts are separate from the telemetry and MAP models.
export const conditions = ['安静', '+10 dB SNR', '+5 dB SNR', '0 dB SNR'];
export const listLength = 50;
export const speechLevel = 65;
type Scores = [number, number, number, number];
export type Visit = {
  id: string;
  age: number;
  ear: '左耳' | '右耳';
  month: number;
  site: number;
  scenario: number;
  level: number;
  sigma: number;
  disabled?: number;
  redistribute?: boolean;
  t?: number;
  c?: number;
  words: Scores;
  previous?: Scores;
};
// Indices are zero-based, E1–E12 in the UI.
export const visits: Visit[] = [
  {
    id: '01',
    age: 46,
    ear: '右耳',
    month: 3,
    site: 3,
    scenario: 0,
    level: 70,
    sigma: 1.1,
    disabled: 8,
    words: [38, 34, 24, 12],
  },
  {
    id: '02',
    age: 31,
    ear: '左耳',
    month: 8,
    site: 10,
    scenario: 0,
    level: 90,
    sigma: 1.1,
    disabled: 8,
    t: 24,
    c: 72,
    words: [42, 34, 27, 14],
  },
  {
    id: '03',
    age: 57,
    ear: '右耳',
    month: 12,
    site: 5,
    scenario: 2,
    level: 70,
    sigma: 1.3,
    t: 22,
    c: 75,
    words: [36, 32, 19, 9],
  },
  {
    id: '04',
    age: 38,
    ear: '左耳',
    month: 15,
    site: 5,
    scenario: 1,
    level: 70,
    sigma: 2.5,
    words: [46, 38, 21, 8],
  },
  {
    id: '05',
    age: 62,
    ear: '右耳',
    month: 18,
    site: 6,
    scenario: 1,
    level: 80,
    sigma: 1.4,
    disabled: 6,
    redistribute: true,
    words: [40, 31, 20, 12],
  },
  {
    id: '06',
    age: 52,
    ear: '左耳',
    month: 24,
    site: 9,
    scenario: 1,
    level: 70,
    sigma: 1.2,
    t: 34,
    c: 58,
    words: [41, 34, 20, 12],
    previous: [40, 33, 21, 11],
  },
];
export function visitFrom(search: string) {
  const q = new URLSearchParams(search);
  return visits.find((v) => v.id === q.get('ci'));
}
export function speechPreset(search: string) {
  const visit = visitFrom(search);
  if (!visit) return;
  const q = new URLSearchParams(search);
  const idx = Number(q.get('condition'));
  const condition = Number.isInteger(idx) && idx >= 0 && idx < conditions.length ? idx : 0;
  const previous = q.get('visit') === 'previous' && !!visit.previous;
  const hits = (previous ? visit.previous! : visit.words)[condition];
  return {
    visit,
    condition,
    previous,
    hits,
    label: `CI-${visit.id} · ${visit.ear} · ${previous ? '上次' : '本次'} · ${conditions[condition]}`,
  };
}
