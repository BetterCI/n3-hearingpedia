import { mean } from './studio/core.ts';

export type PupilPlan = { offset: number; amplitude: number; peak: number; blink: boolean; late: boolean };
export function pupilData(p: PupilPlan) {
  const [from, to] = p.late ? [2.5, 5] : [0, 2.5];
  const times = Array.from({ length: 121 }, (_, i) => (i - 20) / 20);
  function series(base: number, amplitude: number, peak: number, blink: boolean) {
    const raw = times.map((t) => {
      if (blink && Math.abs(t - peak) < 0.28) return null;
      const x = Math.max(0, t) / peak;
      return base + amplitude * Math.pow(x * Math.exp(1 - x), 4);
    });
    const baseline = mean(raw.slice(0, 20) as number[]);
    const corrected = raw.map((x) => (x === null ? null : x - baseline));
    const window = corrected.flatMap((x, i) =>
      x !== null && times[i] >= from && times[i] < to ? [{ x, t: times[i] }] : [],
    );
    const max = window.reduce((a, b) => (a.x > b.x ? a : b));
    return {
      raw,
      baseline,
      corrected,
      peak: max.x,
      at: max.t,
      count: window.length,
      average: mean(window.map((r) => r.x)),
    };
  }
  return {
    times,
    from,
    to,
    A: series(3.5, 0.25, 2, false),
    B: series(3.5 + p.offset, p.amplitude, p.peak, p.blink),
  };
}
export function pupilCsv(p: PupilPlan) {
  const d = pupilData(p);
  return [
    'source,time_s,baseline_window,analysis_window,a_mm,b_mm,a_change_mm,b_change_mm,b_offset_mm,b_amplitude_mm,b_peak_s,blink',
    ...d.times.map((t, i) =>
      [
        'synthetic',
        t,
        Number(t < 0),
        Number(t >= d.from && t < d.to),
        d.A.raw[i]?.toFixed(6),
        d.B.raw[i]?.toFixed(6),
        d.A.corrected[i]?.toFixed(6),
        d.B.corrected[i]?.toFixed(6),
        p.offset,
        p.amplitude,
        p.peak,
        Number(p.blink),
      ].join(','),
    ),
  ].join('\r\n');
}
