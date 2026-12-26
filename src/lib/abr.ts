// Synthetic, trigger-aligned teaching data. Time in ms, potentials in µV.
// Reference settings follow the ABR entry's figure-sources.json, not clinical norms.
export const times = Array.from({ length: 241 }, (_, i) => i / 20);
export const marks = ['I', 'III', 'V', 'V 后谷'];
export const scenarios = ['词条图 1', '整体延后', 'I 波不清'];
export const ears = ['右耳', '左耳'];
export const stimuli = ['短声', '500 Hz 短纯音', '2 kHz 短纯音'];
export const levels = [60, 50, 40, 30, 20, 10];
export const averages = [16, 64, 256, 1024];
export const decisions = ['可重复响应', '未检出', '不确定'] as const;
export type Decision = (typeof decisions)[number];
const pulse = (t: number, center: number, width: number) => Math.exp(-0.5 * ((t - center) / width) ** 2);
const rms = (values: number[]) => Math.sqrt(values.reduce((s, v) => s + v * v, 0) / values.length);

export function waveform(t: number, early = true) {
  const first = early ? 0.23 * pulse(t, 1.7, 0.13) - 0.14 * pulse(t, 2.16, 0.16) : 0;
  return (
    first +
    0.073 * pulse(t, 2.85, 0.15) -
    0.042 * pulse(t, 3.2, 0.12) +
    0.29 * pulse(t, 3.8, 0.18) -
    0.125 * pulse(t, 4.24, 0.16) +
    0.095 * pulse(t, 4.84, 0.15) +
    0.435 * pulse(t, 5.5, 0.22) -
    0.19 * pulse(t, 6.5, 0.38) +
    0.059 * pulse(t, 7.65, 0.3) -
    0.035 * pulse(t, 8.55, 0.44)
  );
}
export type Picks = (number | null)[];
export function example(index: number) {
  const delay = index === 1 ? 0.8 : 0;
  const values = times.map((t) => waveform(t - delay, index !== 2));
  const reference: Picks = [1.7, 3.8, 5.5, 6.5].map((ms, i) =>
    index === 2 && i === 0 ? null : Math.round((ms + delay) * 20),
  );
  return { values, reference };
}
export function metrics(values: number[], picks: Picks) {
  const diff = (i: number, j: number) => {
    const a = picks[i],
      b = picks[j];
    return a == null || b == null || a >= b ? null : times[b] - times[a];
  };
  const [, , peak, trough] = picks;
  return {
    iIII: diff(0, 1),
    iiiV: diff(1, 2),
    iV: diff(0, 2),
    amplitude:
      peak != null && trough != null && trough > peak && values[peak] > values[trough]
        ? values[peak] - values[trough]
        : null,
  };
}
// Figure 2. Offsetting by the longest delay keeps all input times non-negative.
export function arrivals(percent: number) {
  return [4.5, 3.3, 2.3, 1.5, 1].map((delay, i) => {
    const input = ((4.5 - delay) * percent) / 100;
    return { frequency: [0.5, 1, 2, 4, 8][i], delay, input, arrival: input + delay };
  });
}

function noise(seed: number, count: number) {
  // Fixed, band-limited pseudo-noise normalized before applying the ideal averaging law.
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const terms = Array.from({ length: 28 }, () => ({ frequency: 0.12 + 1.35 * random(), phase: random() }));
  const raw = times.map((t) =>
    terms.reduce((s, { frequency, phase }) => s + Math.sin(2 * Math.PI * (frequency * t + phase)), 0),
  );
  const mean = raw.reduce((s, v) => s + v, 0) / raw.length;
  const zero = raw.map((v) => v - mean);
  const gain = 0.7 / (Math.sqrt(count) * rms(zero));
  return zero.map((v) => v * gain);
}
export function split(a: number[], b: number[]) {
  const mean = a.map((v, i) => (v + b[i]) / 2),
    difference = a.map((v, i) => (v - b[i]) / 2);
  return { a, b, mean, difference, residual: rms(difference) };
}
export function polarity({
  blocked,
  artifact,
  cm,
  count,
}: {
  blocked: boolean;
  artifact: boolean;
  cm: boolean;
  count: number;
}) {
  const a = noise(731, count),
    b = noise(92, count);
  const single = (sign: number, n: number[]) =>
    times.map((t, i) => {
      const neural = blocked ? 0 : waveform(t);
      const reversing = blocked || !cm ? 0 : 0.26 * Math.sin(2 * Math.PI * 1.45 * t) * pulse(t, 1.8, 0.72);
      const electrical = artifact
        ? 0.42 * Math.cos(2 * Math.PI * 2.1 * (t - 0.55)) * pulse(t, 0.55, 0.23)
        : 0;
      return neural + sign * (reversing + electrical) + n[i];
    });
  return split(single(1, a), single(-1, b));
}
export const noiseLimit = 0.04;
export interface Run {
  ear: number;
  stimulus: number;
  level: number;
  count: number;
}
export const defaultRun: Run = { ear: 0, stimulus: 0, level: 60, count: 256 };
// Only the short-click right-ear calibration points reproduce the four amplitude factors of figure 4.
export function response(p: Run) {
  const floor = [
    [30, 50],
    [40, 60],
    [30, 40],
  ][p.stimulus][p.ear];
  return responseAtFloor(p, floor);
}
// Case exercises specify their own synthetic response onset, independent of the audiogram.
export function responseAtFloor(p: Run, floor: number | null) {
  if (floor === null) floor = Infinity;
  const above = p.level - floor;
  const gain = above < 0 ? 0 : above === 0 ? 0.4 : above === 10 ? 0.7 : above === 20 ? 0.85 : 1;
  const shift = [0, 1.65, 0.4][p.stimulus] + (60 - p.level) * 0.035;
  const seed = (1 + p.ear) * 9991 + p.stimulus * 97 + p.level;
  const clean = times.map((t) => waveform(t - shift, above >= 20) * gain);
  const repeat = (salt: number) => noise(seed + salt, p.count).map((v, i) => v + clean[i]);
  const pair = split(repeat(3), repeat(709));
  // Answer key from known simulation inputs. This is not a classifier for real recordings.
  const expected: Decision = pair.residual > noiseLimit ? '不确定' : gain ? '可重复响应' : '未检出';
  return { ...pair, gain, expected };
}
export interface Attempt extends Run {
  choice: Decision;
  expected: Decision;
  residual: number;
}
export function judge(p: Run, choice: Decision): Attempt {
  const { expected, residual } = response(p);
  return { ...p, choice, expected, residual };
}
export function latest(history: Attempt[], run: Run) {
  const scoped = history.filter((h) => h.ear === run.ear && h.stimulus === run.stimulus);
  return levels.map((level) => scoped.filter((h) => h.level === level).at(-1));
}
export function bracket(history: Attempt[], run: Run) {
  const valid = latest(history, run).filter(
    (r): r is Attempt => !!r && r.choice === r.expected && r.choice !== '不确定',
  );
  const yes = valid.filter((r) => r.choice === '可重复响应').at(-1)?.level;
  const no = valid.find((r) => r.choice === '未检出')?.level;
  if (yes === undefined || no === undefined || yes - no !== 10) return null;
  return { low: no, high: yes };
}
export function attemptsCSV(history: Attempt[]) {
  const heading =
    'run,ear,stimulus,level_dBnHL,averages_per_trace,half_difference_rms_uV,choice,simulation_key,correct';
  return [
    heading,
    ...history.map((r, i) =>
      [
        i + 1,
        r.ear ? 'L' : 'R',
        stimuli[r.stimulus],
        r.level,
        r.count,
        r.residual.toFixed(6),
        r.choice,
        r.expected,
        Number(r.choice === r.expected),
      ].join(','),
    ),
  ].join('\r\n');
}
