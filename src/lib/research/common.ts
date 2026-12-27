import { fs, random, clamp, gate, sine, signal } from '../studio/core.ts';
export type Knob = [
  name: string,
  min: number,
  max: number,
  step: number,
  initial: number,
  unit?: string,
  labels?: string[],
];
export type Params = number[];
export interface Series {
  name: string;
  data: ArrayLike<number>;
  points?: boolean;
}
export interface Chart {
  title: string;
  axis: string;
  x: number[];
  lines: Series[];
  bounds?: [number, number];
  points?: boolean;
  heat?: boolean;
  heatMax?: number;
}
export interface View {
  charts: Chart[];
  sounds: Record<string, Float32Array>;
  readout: string;
  note: string;
  extra?: (string | number)[][];
}
export interface Item {
  level: number;
  variant: number;
  seed: number;
}
export interface Answer extends Item {
  choice: number;
  key: number | null;
  ms: number;
}
export interface Session {
  simulated: boolean;
  params: number[];
  seed: number;
  items: Item[];
  rows: Answer[];
}
export interface Task {
  factor: string;
  levels: (p: Params) => number[];
  variants: number;
  prompt: string;
  cue?: (t: Item) => string;
  labels: string[];
  plan: string;
  correct: (p: Params, t: Item) => number | null;
  stimulus: (p: Params, t: Item) => Float32Array;
  example: (p: Params, t: Item, r: () => number) => number;
  interpret?: (s: Session, stats: Stat[]) => string;
  // Rows are factor levels and columns are the crossed within-level conditions.
  variantLabels?: string[];
  defaultReps?: number;
}
export interface Lesson {
  id: string;
  title: string;
  question: string;
  knobs: Knob[];
  presets: [string, Params][];
  guide: string;
  ref: [string, string];
  reading?: [title: string, url: string];
  view: (p: Params, seed: number) => View;
  task?: Task;
}
export interface Stat {
  x: number;
  n: number;
  positive: number;
  proportion: number | null;
  mean: number | null;
  hits: number;
  targets: number;
  alarms: number;
}
export const init = (l: Lesson) => l.knobs.map((k) => k[4]);
export const display = (k: Knob, v: number) => k[6]?.[v] ?? String(+v.toFixed(4)) + (k[5] ? ' ' + k[5] : '');
export const vector = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
export const axis = (n: number, start: number, end: number) =>
  vector(n, (i) => start + ((end - start) * i) / Math.max(1, n - 1));
export const peak = (x: ArrayLike<number>) => {
  let m = 0;
  for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
  return m;
};
export function join(parts: Float32Array[], ms: number) {
  const gap = Math.round((fs * ms) / 1000);
  const out = new Float32Array(parts.reduce((a, x) => a + x.length, 0) + gap * (parts.length - 1));
  let cursor = 0;
  for (const part of parts) {
    out.set(part, cursor);
    cursor += part.length + gap;
  }
  return out;
}
export function pip(hz: number, ms: number) {
  return signal(Math.round((ms * fs) / 1000), (i) => sine(hz, i / fs) * gate(i / fs, ms / 1000, 0.008));
}
export function schedule(task: Task, p: Params, reps: number, seed: number, simulated = false): Session {
  if (!Number.isInteger(reps) || reps < 1 || reps > 20 || !Number.isInteger(seed) || seed < 1 || seed > 999999)
    throw Error('实验设置无效');
  const rand = random(seed);
  const items: Item[] = [];
  for (const level of task.levels(p)) {
    for (let k = 0; k < reps; k++)
      for (let variant = 0; variant < task.variants; variant++) {
        items.push({ level, variant, seed: Math.floor(rand() * 0x40000000) });
      }
  }
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  const s: Session = { items, params: p.slice(), seed, simulated, rows: [] };
  if (simulated)
    for (const t of items) {
      const key = task.correct(p, t);
      const choice = task.example(p, t, rand);
      s.rows.push({ ...t, key, choice, ms: Math.round(230 + rand() * 720) });
    }
  return s;
}
export function score(s: Session): Stat[] {
  return [...new Set(s.items.map((i) => i.level))]
    .sort((a, b) => a - b)
    .map((x) => {
      const rows = s.rows.filter((r) => r.level === x),
        n = rows.length;
      const count = (f: (r: Answer) => boolean) => rows.filter(f).length;
      const positive = count((r) => (r.key === null ? r.choice === 1 : r.choice === r.key));
      return {
        x,
        n,
        positive,
        proportion: n ? positive / n : null,
        mean: n ? Math.round(rows.reduce((a, r) => a + r.ms, 0) / n) : null,
        hits: count((r) => r.choice === 1 && r.key === 1),
        targets: count((r) => r.key === 1),
        alarms: count((r) => r.choice === 1 && r.key === 0),
      };
    });
}
export const percent = (v: number | null) => (v === null ? '—' : (100 * clamp(v)).toFixed(1) + '%');
export type Matrix = (string | number)[][];
export function byVariant(task: Task, s: Session): Matrix {
  if (!task.variantLabels) return [];
  const labels = task.variantLabels;
  return [
    [task.factor, ...labels],
    ...score(s).map(({ x }) => [
      x,
      ...labels.map((_, i) => {
        const cell = s.rows.filter((r) => r.level === x && r.variant === i);
        return cell.length ? percent(cell.filter((r) => r.choice === 1).length / cell.length) + ' (n=' + cell.length + ')' : '—';
      }),
    ]),
  ];
}
export function encode(rows: Matrix) {
  return (
    '\uFEFF' +
    rows.map((row) => row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(',')).join('\r\n')
  );
}
export function records(l: Lesson, s: Session): Matrix {
  const task = l.task!;
  return [
    [
      'module',
      'source',
      'seed',
      'index',
      'planned',
      'item_seed',
      task.factor,
      'variant',
      'key',
      'choice',
      'label',
      'correct',
      'rt_from_offset_ms',
      ...l.knobs.map((k) => 'setup_' + k[0] + (k[5] ? ' (' + k[5] + ')' : '')),
    ],
    ...s.rows.map((r, i) => [
      l.id,
      s.simulated ? 'simulation' : 'participant',
      s.seed,
      i + 1,
      s.items.length,
      r.seed,
      r.level,
      r.variant,
      r.key ?? '',
      r.choice,
      task.labels[r.choice],
      r.key === null ? '' : +(r.key === r.choice),
      r.ms,
      ...s.params,
    ]),
  ];
}
export function chartRows(l: Lesson, p: Params, seed: number, view: View): Matrix {
  const rows: Matrix = [
    [
      'module',
      'seed',
      'plot',
      'series',
      'axis',
      'x',
      'y',
      ...l.knobs.map((k) => k[0] + (k[5] ? ' (' + k[5] + ')' : '')),
    ],
  ];
  for (const c of view.charts)
    for (const line of c.lines)
      c.x.forEach((x, i) => rows.push([l.id, seed, c.title, line.name, c.axis, x, line.data[i], ...p]));
  return rows;
}
export function crossing(stats: Stat[]) {
  // T3 reporting must actually cross 50% from below. A touch, plateau, or
  // reversed trend is not evidence for the intended T2-to-T3 transition.
  if (stats.some((s) => s.proportion === null) ||
      (stats[0]?.proportion ?? 1) >= 0.5 || (stats.at(-1)?.proportion ?? 0) <= 0.5) return null;
  const crossings: number[] = [];
  for (let i = 0; i < stats.length; i++) {
    const current = stats[i],
      prev = stats[i - 1],
      v = current.proportion;
    if (v === null) continue;
    if (v === 0.5) crossings.push(current.x);
    if (prev && prev.proportion !== null && (prev.proportion - 0.5) * (v - 0.5) < 0)
      crossings.push(prev.x + ((0.5 - prev.proportion) * (current.x - prev.x)) / (v - prev.proportion));
  }
  return crossings.length === 1 ? crossings[0] : null;
}
