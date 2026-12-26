import { cases, earName, frequencies, type Ear } from './audiometry.ts';

export type Path = 'air' | 'bone';
export const paths: Path[] = ['air', 'bone'];
export const pathName = { air: '气导', bone: '骨导' };
export const boneFrequencies = frequencies.slice(0, 5);
export const ceiling = { air: 100, bone: 70 };
export const opposite = (ear: Ear): Ear => (ear === 'R' ? 'L' : 'R');
export interface Task {
  caseId: number;
  ear: Ear;
  hz: number;
  path: Path;
}
export type Mask = number | null;
export type Phase = 'baseline' | 'under' | 'stable' | 'over';
export const phaseName = { baseline: '未掩蔽', under: '掩蔽不足', stable: '稳定区', over: '过度掩蔽' };
export interface Probe {
  level: number;
  heard: boolean;
  hit: boolean;
  repeats: number;
}
export interface Measurement {
  mask: Mask;
  level: number;
  nr: boolean;
  phase: Phase;
  probes: Probe[];
}
export interface Run {
  task: Task;
  points: Measurement[];
}
export type Book = Map<string, Run>;

// Synthetic bone conduction reference curves. Same case and frequency order as the AC exercise.
// These numbers, attenuation constants and ceilings serve the interactive illustration only.
export const bone: Record<Ear, number[]>[] = [
  { R: [5, 5, 5, 5, 10], L: [10, 5, 10, 5, 5] },
  { R: [10, 10, 5, 10, 10], L: [10, 10, 5, 5, 10] },
  { R: [10, 10, 15, 30, 50], L: [10, 10, 20, 35, 55] },
  { R: [15, 20, 30, 35, 40], L: [10, 15, 20, 30, 35] },
  { R: [5, 10, 10, 15, 20], L: [30, 35, 40, 60, 80] },
];
export const key = (t: Task) => [t.caseId, t.ear, t.hz, t.path].join('-');
export function runFor(book: Book, t: Task) {
  const id = key(t);
  if (!book.has(id)) book.set(id, { task: { ...t }, points: [] });
  return book.get(id)!;
}
export function refs(t: Task, ear: Ear) {
  const i = boneFrequencies.indexOf(t.hz);
  if (i === -1 || !cases[t.caseId] || !bone[t.caseId]) throw new Error('Invalid masking task');
  return { air: cases[t.caseId][ear][i]!, bone: bone[t.caseId][ear][i] };
}
// The ladder is anchored to the fictional opposite ear's preset AC value.
// Never derive a masking level from a user's equipment or from a real listener.
export function ladder(t: Task): Mask[] {
  const values: Mask[] = [null];
  for (let m = refs(t, opposite(t.ear)).air; m <= 100; m += 10) values.push(m);
  return values;
}
export function model(t: Task, mask: Mask) {
  const test = refs(t, t.ear),
    other = refs(t, opposite(t.ear));
  const elevation = mask === null ? 0 : Math.max(0, mask - other.air);
  const spill = mask === null ? 0 : Math.max(0, mask - 40 - test.bone);
  const direct = test[t.path] + spill;
  const cross = other.bone + (t.path === 'air' ? 40 : 0) + elevation;
  const phase: Phase = mask === null ? 'baseline' : spill > 0 ? 'over' : cross < direct ? 'under' : 'stable';
  return { threshold: Math.min(direct, cross), direct, cross, phase };
}
export function trial(t: Task, mask: Mask, level: number, history: Probe[]) {
  const heard = level >= model(t, mask).threshold;
  const prev = history.at(-1);
  const hit = heard && !!prev && !prev.heard && level === prev.level + 5;
  const repeats = history.filter((p) => p.level === level && p.hit).length + Number(hit);
  const probe: Probe = { level, heard, hit, repeats };
  history.push(probe);
  return probe;
}
export function nextProbe(t: Task, p: Probe) {
  if ((!p.heard && p.level === ceiling[t.path]) || p.repeats >= 2) return null;
  return Math.max(-10, Math.min(ceiling[t.path], p.level + (p.heard ? -10 : 5)));
}
export function save(run: Run, mask: Mask, probes: Probe[]) {
  const p = probes.at(-1);
  if (!p || !ladder(run.task).includes(mask) || nextProbe(run.task, p) !== null) return;
  const reading: Measurement = {
    mask,
    level: p.level,
    nr: !p.heard,
    phase: model(run.task, mask).phase,
    probes: [...probes],
  };
  run.points = run.points
    .filter((m) => m.mask !== mask)
    .concat(reading)
    .sort((a, b) => (a.mask ?? -1) - (b.mask ?? -1));
  return reading;
}
export function automatic(run: Run, mask: Mask) {
  const probes: Probe[] = [];
  let level: number | null = 30;
  while (level !== null && probes.length < 48) {
    level = nextProbe(run.task, trial(run.task, mask, level, probes));
  }
  const reading = save(run, mask, probes);
  if (!reading) throw new Error('No simulated endpoint');
  return reading;
}
export function plateau(run?: Run) {
  if (!run?.points.some((p) => p.mask === null)) return;
  const pts = run.points.filter((p) => p.mask !== null);
  for (let i = 2; i < pts.length; i++) {
    const three = pts.slice(i - 2, i + 1);
    const start = three[0].mask!;
    if (
      three.every(
        (p, j) => p.mask === start + 10 * j && !p.nr && p.phase === 'stable' && p.level === three[0].level,
      )
    ) {
      return { start, end: three[2].mask!, level: three[0].level };
    }
  }
}
export function nextMask(run: Run) {
  return ladder(run.task).find((m) => !run.points.some((p) => p.mask === m));
}
export function gap(book: Book, t: Task) {
  const ac = plateau(book.get(key({ ...t, path: 'air' })));
  const bc = plateau(book.get(key({ ...t, path: 'bone' })));
  return ac && bc ? ac.level - bc.level : null;
}
export const maskText = (m: Mask) => (m === null ? '未掩蔽' : String(m));
export const pointText = (p?: Measurement) => (!p ? '—' : p.nr ? 'NR ↓' : String(p.level));
export function completed(book: Book, caseId: number) {
  return [...book.values()].filter((r) => r.task.caseId === caseId && r.points.length);
}
export function exportCSV(book: Book, id: number) {
  const rows = [
    '病例,测试侧,频率 Hz,途径,对侧,掩蔽级 dB EML,阈值或上限 dB HL,无反应,模型状态,平台确认值 dB HL,气骨导差 dB,给声序号,给声级 dB HL,有应答,上升命中',
  ];
  for (const r of completed(book, id)) {
    const t = r.task;
    for (const p of r.points)
      p.probes.forEach((a, i) =>
        rows.push(
          [
            id + 1,
            earName[t.ear],
            t.hz,
            pathName[t.path],
            earName[opposite(t.ear)],
            maskText(p.mask),
            p.level,
            +p.nr,
            phaseName[p.phase],
            plateau(r)?.level ?? '',
            gap(book, t) ?? '',
            i + 1,
            a.level,
            +a.heard,
            +a.hit,
          ].join(','),
        ),
      );
  }
  return '\ufeff' + rows.join('\r\n');
}
