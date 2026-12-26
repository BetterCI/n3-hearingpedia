import { arrayReport, impedance, measure, type Setup } from './ci-objective.ts';
import { corr, random } from './studio/core.ts';

// Synthetic exercises. The unmasked ECAP is the scale for both models, never a clinical fit.
export const intervals = [0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6];
export const t0 = 0.35;
export const referenceTau = 0.9;
export const referenceSigma = 1.3;
function reference(s: Setup, level: number) {
  const record = measure(s, level);
  return record?.detected ? record.mark.amp : null;
}
export function recovery(s: Setup, level: number, tau: number) {
  const amplitude = reference(s, level);
  if (amplitude === null || !(tau > 0)) return null;
  const fraction = (mpi: number, time: number) => 1 - Math.exp(-Math.max(0, mpi - t0) / time);
  const rows = intervals.map((mpi) => {
    const ratio = fraction(mpi, tau);
    return { mpi, ratio, amp: amplitude * ratio, standard: fraction(mpi, referenceTau) };
  });
  return { amplitude, rows, half: t0 + tau * Math.LN2 };
}

export function spread(s: Setup, level: number, sigma: number) {
  const amplitude = reference(s, level);
  if (amplitude === null || !(sigma > 0)) return null;
  const rows = arrayReport(s).map(({ blocked }, i) => {
    const separation = Math.abs(i - s.site);
    const ratio = blocked ? null : Math.exp(-0.5 * (separation / sigma) ** 2);
    return { index: i, separation, ratio, amp: ratio === null ? null : ratio * amplitude };
  });
  // Only interpolate between adjacent usable contacts, never across a gap or outside the array.
  function crossing(direction: number) {
    let previous = 1;
    for (let i = s.site + direction; rows[i]; i += direction) {
      const v = rows[i].ratio;
      if (v === null) break;
      if (v <= 0.5) return i + 1 - (direction * (0.5 - v)) / (previous - v);
      previous = v;
    }
    return null;
  }
  const left = crossing(-1),
    right = crossing(1);
  return { amplitude, rows, left, right, width: left === null || right === null ? null : right - left };
}

// Scalp traces have independent noise, averaging and peak criteria. eCAP subtraction does not apply.
export const brainAverages = [256, 512, 1024, 2048];
export const brainTimes = Array.from({ length: 401 }, (_, i) => i / 50);
export const zoomStart = 60;
export function eabr(s: Setup, level: number, count: number, delay: number) {
  if (impedance(s.scenario, s.site, s.repeat).blocked) return null;
  const strength = Math.max(0, level - (40 + (s.site % 4) * 2)) / 30;
  const iii = 2.24 + ((s.site % 3) - 1) * 0.04 + (70 - level) * 0.002;
  const v = iii + 2.04 + delay;
  function take(n: number) {
    const rng = random(1773 + level * 83 + s.site * 163 + n * 1009);
    let noise = 0;
    return brainTimes.map((t) => {
      const bell = (center: number, w: number) => Math.exp(-0.5 * ((t - center) / w) ** 2);
      const artifact = level * 0.08 * (bell(0.14, 0.055) - 0.64 * bell(0.31, 0.09) + 0.18 * bell(0.57, 0.14));
      const neural =
        0.29 * bell(iii, 0.15) -
        0.19 * bell(iii + 0.39, 0.2) +
        0.43 * bell(v, 0.21) -
        0.26 * bell(v + 0.56, 0.25);
      noise = 0.8 * noise + (rng() + rng() + rng() - 1.5) * 1.3;
      return artifact + strength * neural + noise / Math.sqrt(count);
    });
  }
  const a = take(0),
    b = take(1);
  const mean = a.map((val, i) => (val + b[i]) / 2);
  function check(label: string, start: number, end: number) {
    const lo = Math.round(start * 50),
      hi = Math.round(end * 50);
    const peak = (trace: number[]) => {
      const segment = trace.slice(lo, hi + 1);
      const amplitude = Math.max(...segment);
      const index = lo + segment.indexOf(amplitude);
      return { amplitude, index, time: brainTimes[index] };
    };
    const x = peak(a),
      y = peak(b),
      avg = peak(mean);
    const similarity = corr(a.slice(lo, hi + 1), b.slice(lo, hi + 1));
    const detected =
      similarity >= 0.65 && Math.abs(x.index - y.index) <= 10 && Math.min(x.amplitude, y.amplitude) >= 0.12;
    return { label, start, end, x, y, similarity, mark: detected ? avg : null };
  }
  const early = check('eIII', 1.6, 3.1),
    late = check('eV', 3.4, 6.4);
  const gap = early.mark && late.mark ? late.mark.time - early.mark.time : null;
  return { a, b, mean, early, late, gap };
}
