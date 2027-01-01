import { getScene, models, scenes } from './catalog.ts';
export const hz = [250, 500, 1000, 2000, 4000, 8000];
export const presets = [
  [30, 30, 30, 30, 30, 30],
  [20, 25, 25, 30, 35, 40],
  [35, 40, 45, 50, 55, 60],
  [65, 65, 70, 75, 75, 80],
  [5, 5, 10, 30, 65, 80],
  [60, 55, 35, 20, 10, 10],
  [45, 45, 45, 45, 45, 45],
  [5, 10, 10, 20, 55, 25],
  [75, 75, 80, 80, 85, 90],
  [25, 30, 45, 55, 65, 70],
];
export function profile(i: number) {
  return {
    left: [...presets[i]],
    right: [...(i === 8 ? [0, 0, 0, 0, 0, 0] : i === 9 ? presets[1] : presets[i])],
    recruit: i > 0,
    // Smearing is a bilateral control. Keep the reference ear intact for unilateral loss.
    smear: i === 0 || i === 8 ? 0 : 2,
    blur: 0,
  };
}
export const ranges: Record<string, number[]> = {
  head: [-180, 180, 1],
  x: [-6, 6, 0.1],
  z: [-6, 6, 0.1],
  room: [3, 40, 1],
  decay: [0, 3, 0.01],
  wall: [0, 1, 0.01],
  spacing: [0.08, 1, 0.01],
  snr: [-15, 20, 1],
  speed: [0.75, 1.25, 0.05],
  talkers: [0, 2, 1],
  separation: [0, 110, 5],
  target: [0, 3, 1],
  solo: [-1, 3, 1],
  age: [0, 79, 1],
  sex: [0, 1, 1],
  quantile: [0, 2, 1],
  smear: [0, 8, 1],
  blur: [0, 75, 5],
  channels: [2, 20, 1],
  peaks: [1, 20, 1],
  cut: [15, 320, 5],
  base: [100, 500, 10],
  shift: [-12, 3, 1],
  spread: [0, 0.5, 0.05],
  dead: [0, 20, 1],
  width: [1, 6, 0.25],
  low: [20, 2000, 10],
  high: [2500, 100000, 500],
  bands: [3, 36, 1],
  dyn: [15, 90, 1],
  ratio: [1, 5, 0.1],
  pinna: [0, 1, 0.05],
  temporal: [5, 250, 5],
  echo: [0.5, 12, 0.1],
  phenomenon: [0, 7, 1],
  rate: [-1, 1, 0.05],
  offset: [-100, 500, 10],
  story: [0, 3, 1],
  take: [0, 2, 1],
  voices: [0, 2, 1],
};
export function defaults(scene: string, model: string) {
  const s = getScene(scene);
  return {
    scene,
    variants: [] as (Record<string, unknown> | null)[],
    slots: ['raw', model === 'raw' ? 'custom' : model],
    active: model === 'raw' ? 0 : 1,
    match: false,
    head: 0,
    x: 0,
    z: 0,
    room: s.room,
    decay: s.decay,
    wall: 0.44,
    spacing: 0.18,
    snr: 0,
    speed: 1,
    talkers: 2,
    separation: 50,
    target: 0,
    solo: -1,
    tracks: s.tracks.map((_, i) => ({
      az: s.speech ? [0, -50, 50, 85][i] : Math.round((s.xy[i][0] - 50) * 1.5),
      dist: i === 0 ? 1.5 : 2.5,
      el: 0,
      vol: i === 0 || (s.speech && i < 3) ? 100 : 48,
      mute: false,
      block: false,
    })),
    age: 65,
    sex: 1,
    quantile: 1,
    ...profile(4),
    atten: true,
    channels: 8,
    peaks: 5,
    cut: 125,
    base: 180,
    shift: 0,
    spread: 0,
    dead: 0,
    width: 2,
    low: 100,
    high: 7000,
    bands: 12,
    dyn: 55,
    ratio: 1.3,
    pinna: 0.5,
    temporal: 80,
    echo: 3,
    phenomenon: 0,
    rate: 0,
    offset: 0,
    story: 0,
    take: 0,
    voices: 0,
    one: false,
    lock: false,
    loop: true,
  };
}
export type Plan = ReturnType<typeof defaults>;
export const clip = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
// Scene geometry and the playback clock are shared. Hearing parameters belong
// to their lane, so two copies of a vocoder can differ in only one setting.
const personal = [
  'spacing',
  'age',
  'sex',
  'quantile',
  'left',
  'right',
  'atten',
  'recruit',
  'smear',
  'blur',
  'channels',
  'peaks',
  'cut',
  'base',
  'shift',
  'spread',
  'dead',
  'width',
  'low',
  'high',
  'bands',
  'dyn',
  'ratio',
  'pinna',
  'temporal',
  'echo',
  'phenomenon',
  'rate',
  'offset',
] as const;
function delta(p: Plan) {
  const d = defaults(p.scene, 'raw');
  return Object.fromEntries(
    personal
      .filter((k) => JSON.stringify(p[k]) !== JSON.stringify(d[k]))
      .map((k) => [k, structuredClone(p[k])]),
  );
}
export function forSlot(p: Plan, i: number) {
  if (p.active === i || !p.variants[i]) return p;
  const d = defaults(p.scene, 'raw');
  return { ...p, ...Object.fromEntries(personal.map((k) => [k, d[k]])), ...p.variants[i] } as Plan;
}
export function activate(p: Plan, i: number) {
  if (i === p.active) return;
  const next = forSlot(p, i);
  p.variants[p.active] = delta(p);
  if (next !== p) for (const k of personal) Object.assign(p, { [k]: structuredClone(next[k]) });
  p.active = i;
  p.variants[i] = null;
}
export function pack(p: Plan) {
  const d = defaults(p.scene, 'raw');
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(p).filter(
        ([k, v]) =>
          ['slots', 'scene', 'active'].includes(k) ||
          JSON.stringify(v) !== JSON.stringify(d[k as keyof Plan]),
      ),
    ),
  );
}
export function unpack(input: string): Plan {
  if (input.length > 6000) throw Error('Length');
  const obj = JSON.parse(input);
  if (!scenes.some((s) => s.id === obj.scene)) throw Error('Scene');
  const p = defaults(obj.scene, 'raw');
  if (
    !Array.isArray(obj.slots) ||
    obj.slots.length < 2 ||
    obj.slots.length > 4 ||
    obj.slots.some((x: unknown) => typeof x !== 'string' || !Object.hasOwn(models, x))
  )
    throw Error('Model');
  p.slots = obj.slots;
  if (Array.isArray(obj.variants) && obj.variants.length) {
    p.variants = p.slots.map((_, i) => {
      const row = obj.variants[i];
      if (!row || typeof row !== 'object') return null;
      const keys = personal.filter((k) => Object.hasOwn(row, k));
      const clean = Object.fromEntries(keys.map((k) => [k, row[k]]));
      return delta(unpack(JSON.stringify({ ...clean, scene: p.scene, slots: ['raw', 'loss'] })));
    });
  }
  const read = (x: unknown, l: number, h: number, step = 1) =>
    typeof x === 'number' && Number.isFinite(x) ? clip(Math.round(x / step) * step, l, h) : l;
  p.active = read(obj.active, 0, p.slots.length - 1);
  for (const k of Object.keys(p) as (keyof Plan)[]) {
    if (!Object.hasOwn(obj, k)) continue;
    if (ranges[k]) {
      const [a, b, c] = ranges[k];
      Object.assign(p, { [k]: read(obj[k], a, b, c) });
    }
    if (typeof p[k] === 'boolean') Object.assign(p, { [k]: obj[k] === true });
  }
  for (const ear of ['left', 'right'] as const)
    if (Array.isArray(obj[ear])) p[ear] = hz.map((_, i) => read(obj[ear][i], -10, 100, 5));
  if (Array.isArray(obj.tracks))
    p.tracks.forEach((t, i) => {
      const a = obj.tracks[i];
      if (!a) return;
      Object.assign(t, {
        az: read(a.az, -180, 180),
        el: read(a.el, -75, 75),
        dist: read(a.dist, 0.5, 16, 0.1),
        vol: read(a.vol, 0, 150),
        mute: a.mute === true,
        block: a.block === true,
      });
    });
  p.target = Math.min(p.target, p.tracks.length - 1);
  p.solo = Math.min(p.solo, p.tracks.length - 1);
  p.peaks = Math.min(p.channels, p.peaks);
  p.dead = Math.min(p.channels, p.dead);
  return p;
}
