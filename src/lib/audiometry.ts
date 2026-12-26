// Deterministic teaching cases. No acoustic measurement or inference from the user's device.
export const frequencies = [250, 500, 1000, 2000, 4000, 8000];
export const order = [1000, 2000, 4000, 8000, 500, 250];
export const ears = ['R', 'L'] as const;
export type Ear = (typeof ears)[number];
export const earName = { R: '右耳', L: '左耳' };
export const minLevel = -10,
  maxLevel = 100;
export const slots = ears.flatMap((ear) => order.map((hz) => ({ ear, hz })));
export type Case = {
  title: string;
  context: string;
  review: string;
  R: (number | null)[];
  L: (number | null)[];
};
// Values are ordered by frequency. null is no response at the simulated ceiling, never a threshold.
export const cases: Case[] = [
  {
    title: '01　双耳正常范围',
    context: '初次练习，先从右耳 1,000 Hz 开始，寻找可重复的最低应答。',
    review: '两耳曲线都靠近听力图上端。留意不同频率间的小幅变化。',
    R: [10, 10, 5, 10, 15, 10],
    L: [15, 10, 10, 5, 10, 15],
  },
  {
    title: '02　传导性听损背景',
    context: '虚构病史提示右耳中耳传音受影响。比较左右耳低频段的记录。',
    review: '右耳的低频气导值较高。传导性背景由案例给定，气骨导差需要另测骨导。',
    R: [45, 40, 35, 30, 25, 25],
    L: [10, 10, 5, 10, 10, 15],
  },
  {
    title: '03　感音神经性听损背景',
    context: '虚构受试者在嘈杂环境中常听不清说话。观察两个耳别随频率的变化。',
    review: '这个案例在高频需要更高的给声级。单凭这种曲线不能判定损伤部位。',
    R: [15, 15, 20, 35, 55, 65],
    L: [10, 15, 25, 40, 60, 70],
  },
  {
    title: '04　混合性听损背景',
    context: '虚构病史包含多种听觉因素。注意左右耳在相同频率上的差异。',
    review: '病例预设有传导和感音两种因素。仅有气导时无法量化两者各自的贡献。',
    R: [45, 50, 55, 65, 70, 80],
    L: [30, 30, 40, 50, 55, 65],
  },
  {
    title: '05　不对称与无反应',
    context: '此病例包含超出模拟量程的频点。若到达上限仍无应答，请记录无反应。',
    review: '带箭头的点表示在模拟上限无应答，不能当作测得的 100 dB HL，也不参与均值。',
    R: [10, 15, 15, 20, 25, 30],
    L: [55, 65, 75, 90, 100, null],
  },
];
export type Mode = 'practice' | 'exam';
export interface Position {
  ear: Ear;
  hz: number;
  level: number;
}
export interface Mark extends Position {
  nr: boolean;
  repeated: boolean;
}
export interface Trial extends Position {
  kind: 'present';
  heard: boolean;
  ascending: boolean;
  hits: number;
}
export type Entry = Trial | (Mark & { kind: 'save' | 'replace' | 'remove' });
export interface Session extends Position {
  mode: Mode;
  caseId: number;
  reveal: boolean;
  submitted: boolean;
  marks: Mark[];
  log: Entry[];
}
export function createSession(mode: Mode = 'practice', caseId = 0): Session {
  if (!cases[caseId]) throw new Error('Unknown case');
  return { mode, caseId, ear: 'R', hz: 1000, level: 30, reveal: false, submitted: false, marks: [], log: [] };
}
export const canCompare = (s: Session) => (s.mode === 'practice' ? s.reveal : s.submitted);
export const target = (s: Session, point: Pick<Position, 'hz' | 'ear'> = s) =>
  cases[s.caseId][point.ear][frequencies.indexOf(point.hz)];
export function same(a: Pick<Position, 'ear' | 'hz'>, b: Pick<Position, 'ear' | 'hz'>) {
  return a.hz === b.hz && a.ear === b.ear;
}
export function findMark(s: Session, p: Pick<Position, 'ear' | 'hz'> = s) {
  return s.marks.find((m) => same(p, m));
}
export const bounded = (value: number) => Math.min(maxLevel, Math.max(minLevel, Math.round(value / 5) * 5)) || 0;
export function select(s: Session, ear: Ear, hz: number, level?: number) {
  if (!frequencies.includes(hz) || !ears.includes(ear)) return;
  s.hz = hz;
  s.ear = ear;
  s.level = bounded(level ?? findMark(s)?.level ?? 30);
}
export function latest(s: Session) {
  const t = s.log.at(-1);
  return t?.kind === 'present' && same(t, s) && t.level === s.level ? t : undefined;
}
// Count only independently ascending detections following a miss one step below.
// Recording or removing a value starts a fresh search at this frequency.
export function present(s: Session): Trial | undefined {
  if (s.submitted) return;
  const { ear, hz, level } = s;
  const threshold = target(s);
  const heard = threshold !== null && level >= threshold;
  const previous: Trial[] = [];
  for (let i = s.log.length - 1; i >= 0; i--) {
    const row = s.log[i];
    if (!same(row, s)) continue;
    if (row.kind !== 'present') break;
    previous.push(row);
  }
  const last = previous[0];
  const ascending = !!last && !last.heard && last.level + 5 === level;
  const hits =
    previous.filter((t) => t.ascending && t.heard && t.level === level).length + Number(ascending && heard);
  const trial: Trial = { kind: 'present', ear, hz, level, heard, ascending, hits };
  s.log.push(trial);
  return trial;
}
export function nextLevel(t: Trial) {
  if ((t.heard && t.hits >= 2) || (!t.heard && t.level === maxLevel)) return null;
  return bounded(t.level + (t.heard ? -10 : 5));
}
export function canRecord(s: Session) {
  const t = latest(s);
  return !s.submitted && !!t && (t.heard || t.level === maxLevel);
}
export function record(s: Session) {
  const t = latest(s);
  if (!t || !canRecord(s)) return;
  const old = findMark(s);
  const mark: Mark = { ear: t.ear, hz: t.hz, level: t.level, nr: !t.heard, repeated: t.hits >= 2 };
  if (old) s.marks.splice(s.marks.indexOf(old), 1, mark);
  else s.marks.push(mark);
  s.log.push({ ...mark, kind: old ? 'replace' : 'save' });
  const index = slots.findIndex((p) => same(p, s));
  const next = slots
    .slice(index + 1)
    .concat(slots.slice(0, index))
    .find((p) => !findMark(s, p));
  if (next) select(s, next.ear, next.hz);
  return mark;
}
export function remove(s: Session) {
  const m = findMark(s);
  if (!m || s.submitted) return;
  s.marks.splice(s.marks.indexOf(m), 1);
  s.log.push({ ...m, kind: 'remove' });
}
export function submit(s: Session) {
  if (s.mode !== 'exam' || s.submitted || !slots.every((p) => findMark(s, p))) return false;
  s.submitted = true;
  return true;
}
export function differences(s: Session) {
  if (!canCompare(s)) return [];
  return slots.map((p) => {
    const m = findMark(s, p),
      ref = target(s, p);
    const diff = m && !m.nr && ref !== null ? m.level - ref : null;
    const correct = !!m && (m.nr ? ref === null : diff !== null && Math.abs(diff) <= 5);
    return { ...p, mark: m, ref, diff, correct };
  });
}
export function results(s: Session) {
  const rows = differences(s);
  const hits = rows.filter((r) => r.correct).length;
  return {
    hits,
    score: Math.round((hits * 100) / slots.length),
    presentations: s.log.filter((r) => r.kind === 'present').length,
    repeated: s.marks.filter((m) => m.repeated).length,
    measured: s.marks.filter((m) => !m.nr).length,
  };
}
export function average(s: Session, ear: Ear) {
  const points = [500, 1000, 2000].map((hz) => findMark(s, { ear, hz }));
  if (points.some((p) => !p || p.nr)) return null;
  return points.reduce((v, p) => v + p!.level, 0) / points.length;
}
export const markText = (m?: Mark) => (!m ? '—' : m.nr ? 'NR ↓' : String(m.level));
export const actionName = { present: '给声', save: '记录', replace: '修改', remove: '删除' };
export function describe(e: Entry) {
  if (e.kind !== 'present') return e.nr ? '无反应' : e.repeated ? '已重复确认' : '手动记录';
  return (
    (e.heard ? '有应答' : '无应答') +
    (e.ascending ? ' · 上升' + (e.heard ? '第 ' + e.hits + ' 次命中' : '') : '')
  );
}
export function historyCSV(s: Session) {
  return (
    '\ufeff' +
    [
      '序号,操作,耳别,频率 Hz,模拟听力级 dB HL,结果,是否上升,同级上升命中数',
      ...s.log.map((e, i) =>
        [
          i + 1,
          actionName[e.kind],
          earName[e.ear],
          e.hz,
          e.level,
          describe(e),
          e.kind === 'present' ? (e.ascending ? '是' : '否') : '',
          e.kind === 'present' ? e.hits : '',
        ].join(','),
      ),
    ].join('\r\n')
  );
}
