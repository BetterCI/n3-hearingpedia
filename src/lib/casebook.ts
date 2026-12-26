import {
  openCase as start,
  historyCSV as exportLog,
  type Sheet as Session,
  type Attempt as Result,
} from './case-session.ts';
export { viewTest, selectEvidence, pending, submit, progress } from './case-session.ts';
import { cases as audio, frequencies, earName, type Ear } from './audiometry.ts';
import { bone, ceiling } from './masking.ts';
import { examples, measures } from './immittance.ts';
import { assess, dpgram, standardDP } from './oae.ts';
import { responseAtFloor, levels, defaultRun } from './abr.ts';
import { rooms, type Profile, type Test } from '../data/casebook.ts';
import { models, summary } from './speech-room.ts';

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
      if (t === 'speech') {
        const { words, snr } = summary(models[p.id][i]);
        return (
          ear +
          ' ' +
          words.hits +
          '/25，' +
          (snr === null ? '无 50% 点' : (snr > 0 ? '+' : '') + snr + ' dB SNR')
        );
      }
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
export type Sheet = Session<Test> & { initial: boolean; ear: 0 | 1; level: number };
export type Attempt = Result<Test>;
export function openCase(p: Profile): Sheet {
  return { ...start(p), initial: true, ear: p.focus, level: 60 };
}
export function historyCSV(log: Attempt[]) {
  return exportLog(log, (t) => rooms[t].title, '复测左耳发射');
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
