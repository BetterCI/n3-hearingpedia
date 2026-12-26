import { indices, electrode } from './ci-map.ts';
import { corr, random } from './studio/core.ts';
export const levels = [20, 30, 40, 50, 60, 70, 80, 90];
export const averages = [8, 32, 128, 512];
export const times = Array.from({ length: 121 }, (_, i) => i / 100);
export interface Setup {
  scenario: number;
  site: number;
  repeat: boolean;
  averages: number;
  leak: number;
  mismatch: number;
}
export const defaults: Setup = { scenario: 0, site: 5, repeat: false, averages: 128, leak: 0, mismatch: 0 };

const original = [5.7, 5.3, 6.1, 6.7, 5.8, 5.4, 4.9, 5.6, 6.4, 6.9, 7.6, 7.2];
const change = [0.2, -0.2, 0.1, -0.3, -0.1, 0.1, 0.3, 0.2, 0.2, -0.2, 0.1, 0.3];
export function impedance(scenario: number, i: number, repeat: boolean) {
  const flagged = scenario === 0;
  const first = flagged && i === 3 ? 24.6 : flagged && i === 8 ? 0.45 : original[i];
  const second = flagged && i === 8 ? 0.52 : +(original[i] + change[i]).toFixed(2);
  const value = repeat ? second : first;
  // Flags are scripted in the teaching case. No manufacturer cutoffs are assumed.
  const blocked = flagged && (i === 8 || (i === 3 && !repeat));
  const status = blocked
    ? i === 3
      ? '高值待复测'
      : repeat
        ? '低值仍在'
        : '低值待复测'
    : flagged && i === 3
      ? '复测回落'
      : '无提示';
  return { first, second: repeat ? second : null, value, status, blocked };
}
export const arrayReport = (s: Setup) => indices.map((i) => impedance(s.scenario, i, s.repeat));
export const quality = (s: Setup) =>
  impedance(s.scenario, s.site, s.repeat).blocked
    ? '阻抗待复核'
    : s.leak || s.mismatch
      ? '伪迹条件待复核'
      : '';
function bell(t: number, m: number, w: number) {
  return Math.exp(-0.5 * ((t - m) / w) ** 2);
}
function recording(s: Setup, level: number, take: number) {
  const { site: i } = s;
  const rng = random(8203 + level * 97 + i * 59 + take * 471);
  const onset = [42, 45, 40, 37, 39, 36, 47, 49, 40, 44, 48, 46][i];
  const slope = [3.6, 4.2, 3.3, 3.7, 4.1, 4.5, 4.2, 3.8, 4.1, 3.4, 3.2, 3.6][i];
  const scale = s.scenario === 2 && i === 5 ? 0 : s.scenario === 0 && i === 10 ? 0.14 : 1;
  const amplitude = Math.max(0, level - onset) * slope * scale;
  const delay = 0.01 * ((i % 3) - 1) + 0.00045 * (70 - level);
  const noise = () => ((rng() + rng() + rng() + rng() - 2) * 28) / Math.sqrt(s.averages);
  const trace = times.map((t) => {
    const neural = amplitude * (-0.6 * bell(t, 0.29 + delay, 0.053) + 0.4 * bell(t, 0.61 + delay, 0.091));
    const probe = level * 10 * (Math.exp(-t / 0.115) - 0.28 * bell(t, 0.205, 0.082));
    const masker = 78 * bell(t, 0.19, 0.095) - 25 * bell(t, 0.055, 0.045);
    const baseline = 32 * Math.exp(-t / 0.25);
    // D is the shared acquisition transient. All four buffers have independent, repeatable noise.
    const A = baseline + probe + neural + noise();
    const B = baseline + masker + probe * (1 + s.mismatch / 100) + (neural * s.leak) / 100 + noise();
    const C = baseline + masker + noise(),
      D = baseline + noise();
    return { A, B, C, D, neural, net: A - B + C - D };
  });
  return { trace, net: trace.map((r) => r.net) };
}
export function peaks(v: number[]) {
  const pick = (lo: number, hi: number, sign: number) => {
    let best = lo;
    for (let i = lo + 1; i <= hi; i++) if (v[i] * sign > v[best] * sign) best = i;
    return best;
  };
  const n = pick(20, 40, -1),
    p = pick(46, 80, 1);
  return { n, p, amp: v[p] - v[n] };
}
export function measure(s: Setup, level: number) {
  if (impedance(s.scenario, s.site, s.repeat).blocked) return null;
  const a = recording(s, level, 0),
    b = recording(s, level, 1);
  const mean = a.net.map((v, i) => (v + b.net[i]) / 2);
  const mark = peaks(mean),
    x = peaks(a.net),
    y = peaks(b.net);
  const tail = mean.slice(95);
  const noise = Math.sqrt(tail.reduce((sum, v) => sum + v * v, 0) / tail.length);
  const floor = Math.max(18, 5 * noise);
  const similarity = corr(a.net.slice(20, 81), b.net.slice(20, 81));
  const consistent = similarity >= 0.6 && Math.abs(x.n - y.n) <= 5 && Math.abs(x.p - y.p) <= 8;
  const detected =
    !quality(s) &&
    consistent &&
    [a.net, b.net].every((v, i) => {
      const m = i ? y : x;
      return v[m.n] < 0 && v[m.p] > 0 && m.amp >= floor;
    });
  return { a, b, mean, mark, x, y, noise, floor, similarity, consistent, detected, level };
}
export type Point = { level: number; amp: number };
export function fit(points: Point[]) {
  if (points.length < 3) return null;
  const mx = points.reduce((sum, r) => sum + r.level, 0) / points.length;
  const my = points.reduce((sum, r) => sum + r.amp, 0) / points.length;
  const ss = points.reduce((sum, r) => sum + (r.level - mx) ** 2, 0);
  if (!ss) return null;
  const slope = points.reduce((sum, r) => sum + (r.level - mx) * (r.amp - my), 0) / ss;
  if (!(slope > 0)) return null;
  const threshold = mx - my / slope;
  if (!Number.isFinite(threshold) || threshold < 0 || threshold >= Math.min(...points.map((p) => p.level)))
    return null;
  return { slope, threshold };
}
export function growth(s: Setup, excluded: number[] = []) {
  if (impedance(s.scenario, s.site, s.repeat).blocked) return null;
  const rows = levels.map((level) => measure(s, level)!);
  const used = rows.filter((r) => r.detected && !excluded.includes(r.level));
  const result = fit(used.map((r) => ({ level: r.level, amp: r.mark.amp })));
  return { rows, used, result, first: rows.find((r) => r.detected)?.level ?? null };
}
export function csv(
  s: Omit<Setup, 'leak' | 'mismatch'> & Partial<Pick<Setup, 'leak' | 'mismatch'>>,
  fields: string[],
  rows: (number | string | null)[][],
) {
  const prefix = [
    s.scenario + 1,
    electrode(s.site),
    s.repeat ? 'repeat' : 'initial',
    s.averages,
    s.leak ?? null,
    s.mismatch ?? null,
  ];
  return [
    [
      'scenario',
      'selected',
      'impedance_round',
      'averages',
      'residual_percent',
      'mismatch_percent',
      ...fields,
    ].join(','),
    ...rows.map((row) =>
      [...prefix, ...row].map((v) => (typeof v === 'number' ? +v.toFixed(5) : (v ?? ''))).join(','),
    ),
  ].join('\r\n');
}
