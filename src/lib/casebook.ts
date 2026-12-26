import { cases as audio, frequencies, earName, type Ear } from './audiometry.ts';
import { bone, ceiling } from './masking.ts';
import { examples, measures } from './immittance.ts';
import { assess, dpgram, standardDP } from './oae.ts';
import { responseAtFloor, levels, defaultRun } from './abr.ts';
import { rooms, type Profile, type Test } from '../data/casebook.ts';

export function audiogram(p: Profile, ear: Ear) {
  const ac = audio[p.tone][ear],
    bc = bone[p.tone][ear];
  return frequencies.map((hz, i) => {
    const air = ac[i];
    const boneValue = bc[i] == null ? undefined : bc[i] > ceiling.bone ? null : bc[i];
    return { hz, air, bone: boneValue, gap: air != null && boneValue != null ? air - boneValue : null };
  });
}
export function tympanogram(p: Profile, side: number) {
  const c = examples[p.tymp[side]];
  return { c, ...measures(c) };
}
export function emission(p: Profile, side: number, repeat: boolean) {
  const unstable = p.unstable && side === 1 && !repeat;
  const rows = dpgram({ ...standardDP, noise: unstable ? 12 : 0 }, p.attenuation[side]);
  return { rows, unstable: Boolean(unstable), ...assess(rows, 'dp', !unstable) };
}
export function brainstem(p: Profile, ear: number) {
  const series = levels.map((level) => ({
    level,
    ...responseAtFloor({ ...defaultRun, level, ear }, p.onset[ear]),
  }));
  const high = series.filter((s) => s.expected === '可重复响应').at(-1)?.level;
  const low = series.find((s) => s.expected === '未检出')?.level;
  const summary =
    high !== undefined && low !== undefined && high - low === 10
      ? `(${low}, ${high}] dB nHL`
      : low === levels[0]
        ? '上限 60 dB nHL 未检出'
        : '未定区间';
  return { series, summary };
}
export const acText = (value: number | null) => (value === null ? 'NR 100' : String(value));
export const bcText = (value: number | null | undefined) =>
  value === undefined ? '—' : value === null ? 'NR 70' : String(value);
export function finding(p: Profile, t: Test, repeat: boolean) {
  if (t === 'tone') {
    const a = audiogram(p, 'R'),
      b = audiogram(p, 'L');
    if (p.tone === 4) return '左耳 4 kHz 气导 100，8 kHz 无应答';
    if (p.tone === 2) return `4 kHz 气导右 ${a[4].air}、左 ${b[4].air} dB HL`;
    const i = p.tone === 3 ? 3 : 1;
    return `${a[i].hz} Hz 气骨导差右 ${a[i].gap}、左 ${b[i].gap} dB`;
  }
  return [0, 1]
    .map((i) => {
      const ear = i ? '左' : '右';
      if (t === 'tymp') {
        const r = tympanogram(p, i);
        return ear + (r.peak === null ? '平坦' : '峰压 ' + r.peak + ' daPa');
      }
      if (t === 'oae') {
        const r = emission(p, i, repeat);
        return ear + (r.quality ? ` ${r.hits}/6 点达标` : '探头不稳');
      }
      return ear + brainstem(p, i).summary;
    })
    .join(' · ');
}
export type Sheet = {
  active: Test;
  seen: Test[];
  selected: Test[];
  repeat: boolean;
  initial: boolean;
  ear: 0 | 1;
  level: number;
  interpret: number | null;
  plan: number | null;
  result?: Attempt;
};
export type Attempt = {
  id: string;
  title: string;
  seen: Test[];
  selected: Test[];
  repeat: boolean;
  interpretation: string;
  plan: string;
  findingScore: number;
  interpretOK: boolean;
  planOK: boolean;
  score: number;
};
export function openCase(p: Profile): Sheet {
  return {
    active: p.start,
    seen: [p.start],
    selected: [],
    repeat: false,
    initial: true,
    ear: p.focus,
    level: 60,
    interpret: null,
    plan: null,
  };
}
export function viewTest(s: Sheet, t: Test) {
  s.active = t;
  if (!s.seen.includes(t)) s.seen.push(t);
}
export function selectEvidence(s: Sheet, t: Test) {
  if (s.result || !s.seen.includes(t)) return;
  const i = s.selected.indexOf(t);
  if (i >= 0) s.selected.splice(i, 1);
  else if (s.selected.length < 2) s.selected.push(t);
}
export function pending(p: Profile, s: Sheet) {
  if (s.result) return '本次判读已提交';
  if (p.unstable && !s.repeat) return '请在耳声发射页完成左耳复测';
  if (s.selected.length !== 2) return '请从已查看的报告中选取两项依据';
  if (s.interpret === null || !p.interpret.options[s.interpret]) return '请选择综合判断';
  if (s.plan === null || !p.plan.options[s.plan]) return '请选择下一步计划';
  return '';
}
export function submit(p: Profile, s: Sheet): Attempt | undefined {
  if (pending(p, s) || new Set(s.selected).size !== 2 || s.selected.some((t) => !s.seen.includes(t))) return;
  const findingScore = p.keys.filter((t) => s.selected.includes(t)).length;
  const interpretOK = p.interpret.answer === s.interpret,
    planOK = p.plan.answer === s.plan;
  const row: Attempt = {
    id: p.id,
    title: p.title,
    seen: [...s.seen],
    selected: [...s.selected],
    repeat: s.repeat,
    interpretation: p.interpret.options[s.interpret!],
    plan: p.plan.options[s.plan!],
    findingScore,
    interpretOK,
    planOK,
    score: findingScore + Number(interpretOK) + Number(planOK),
  };
  s.result = row;
  return row;
}
export function progress(log: Attempt[]) {
  const first = log.filter((r, i) => log.findIndex((v) => v.id === r.id) === i);
  return { completed: first.length, firstScore: first.reduce((total, r) => total + r.score, 0) };
}
export function historyCSV(log: Attempt[]) {
  const titles = (list: Test[]) => list.map((t) => rooms[t].title).join(' → ');
  const quote = (v: string | number) => '"' + String(v).replaceAll('"', '""') + '"';
  return [
    [
      '序号',
      '病例编号',
      '病例',
      '查阅顺序（含随附报告）',
      '复测左耳发射',
      '所选依据',
      '综合判断',
      '下一步',
      '依据得分',
      '判断得分',
      '计划得分',
      '总分',
      '满分',
    ],
    ...log.map((r, i) => [
      i + 1,
      r.id,
      r.title,
      titles(r.seen),
      r.repeat ? '是' : '否',
      titles(r.selected),
      r.interpretation,
      r.plan,
      r.findingScore,
      Number(r.interpretOK),
      Number(r.planOK),
      r.score,
      4,
    ]),
  ]
    .map((row) => row.map(quote).join(','))
    .join('\r\n');
}
export function toneRows(p: Profile) {
  return (['R', 'L'] as const).flatMap((ear) => {
    const series = audiogram(p, ear);
    return [
      [earName[ear] + '气导', ...series.map((r) => acText(r.air))],
      [earName[ear] + '骨导', ...series.map((r) => bcText(r.bone))],
      [earName[ear] + '气骨导差', ...series.map((r) => (r.gap == null ? '—' : String(r.gap)))],
    ];
  });
}
