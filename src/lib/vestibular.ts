// Synthetic traces only. Directions are always from the simulated participant's point of view.
export type Direction = 1 | -1;
export const direction = (sign: number) => (sign > 0 ? '向右' : sign < 0 ? '向左' : '无方向');
export const samples = (end: number, step: number) =>
  Array.from({ length: Math.floor(end / step) + 1 }, (_, i) => i * step);
export const nysTimes = samples(2000, 5);
export interface Nystagmus {
  fast: Direction;
  speed: number;
  period: number;
}
export function gaze(s: Nystagmus, t: number) {
  const slow = s.period - 50,
    offset = t % s.period,
    half = (s.speed * slow) / 2000;
  if (offset < slow) return { position: s.fast * (half - (s.speed * offset) / 1000), phase: '慢相' };
  const u = (offset - slow) / 50;
  return { position: s.fast * half * (2 * u * u * (3 - 2 * u) - 1), phase: '快相' };
}
export function slowVelocity(s: Nystagmus, a: number, b: number) {
  const start = Math.min(a, b),
    end = Math.max(a, b);
  if (
    start === end ||
    Math.floor(start / s.period) !== Math.floor(end / s.period) ||
    end % s.period > s.period - 50
  )
    return null;
  return (1000 * (gaze(s, end).position - gaze(s, start).position)) / (end - start);
}

export interface Impulse {
  side: Direction;
  gain: number;
  correction: 'early' | 'late' | 'off';
}
export const hitTimes = samples(320, 2);
export const onset = 30,
  offset = 190;
function pulse(t: number, start: number, duration: number) {
  const u = (t - start) / duration;
  return u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u) ** 2;
}
// Velocity in °/s, integrate ms by the trapezoidal rule. All time windows include both endpoints.
function area(v: number[], end: number) {
  let sum = 0;
  for (let i = 1; i < hitTimes.length && hitTimes[i] <= end; i++)
    sum += ((v[i] + v[i - 1]) * (hitTimes[i] - hitTimes[i - 1])) / 2000;
  return sum;
}
export function headImpulse(s: Impulse) {
  const head = hitTimes.map((t) => s.side * 150 * pulse(t, onset, offset - onset));
  const slow = head.map((h) => -h * s.gain);
  const rotation = area(head, offset);
  const start = s.correction === 'early' ? 140 : 230;
  const correction = hitTimes.map((t) =>
    s.correction === 'off' ? 0 : ((-rotation * (1 - s.gain) * 2000) / 48) * pulse(t, start, 48),
  );
  const eye = slow.map((v, i) => v + correction[i]);
  // Ratios use only the impulse window. "Unfiltered" intentionally includes the corrective movement.
  return {
    head,
    slow,
    eye,
    correction,
    rotation,
    gain: -area(slow, offset) / rotation,
    unfiltered: -area(eye, offset) / rotation,
    residual: rotation + area(eye, 320),
    peakCorrection: s.correction === 'off' || s.gain === 1 ? null : start + 24,
  };
}

export const conditions = ['右温', '右冷', '左温', '左冷'];
export const beats = [1, -1, -1, 1];
export type Quartet = [number, number, number, number];
export function caloric(peaks: Quartet) {
  const [rw, rc, lw, lc] = peaks;
  const right = rw + rc,
    left = lw + lc,
    rightBeat = rw + lc,
    leftBeat = rc + lw,
    total = right + left;
  return {
    right,
    left,
    rightBeat,
    leftBeat,
    total,
    // Signed side difference. A positive value means the left ear's sum is smaller.
    side: total ? (100 * (right - left)) / total : null,
    bias: total ? (100 * (rightBeat - leftBeat)) / total : null,
  };
}

export interface Evoked {
  kind: 'c' | 'o';
  response: number;
  muscle: number;
  corrected: boolean;
}
export const vempTimes = samples(80, 1).map((t) => t / 2);
function lobe(t: number, center: number, width: number) {
  return Math.abs(t - center) >= width ? 0 : Math.cos(((t - center) * Math.PI) / (2 * width)) ** 2;
}
// The model isolates contraction as a multiplicative factor only in cervical recordings.
// "response" is the left/right evoked response ratio before any muscle scaling.
export function evoked(s: Evoked) {
  const neck = s.kind === 'c',
    first = neck ? 13 : 10,
    second = neck ? 23 : 15;
  const background = [100, s.muscle];
  const normalize = neck && s.corrected;
  const sides = background.map((emg, i) => {
    const valid = !neck || emg > 0;
    const raw = (i ? s.response : 1) * (neck ? emg : 8);
    const amplitude = valid ? (normalize ? raw / emg : raw) : null;
    const values = vempTimes.map(
      (t) =>
        (amplitude ?? 0) *
        (neck ? 1 : -1) *
        (0.55 * lobe(t, first, neck ? 6 : 3.5) - 0.45 * lobe(t, second, neck ? 8 : 4.5)),
    );
    return {
      valid,
      raw: valid ? raw : null,
      amplitude,
      values,
      site: neck ? (i ? '左侧胸锁乳突肌' : '右侧胸锁乳突肌') : i ? '右眼下' : '左眼下',
    };
  });
  const a = sides[0].amplitude,
    b = sides[1].amplitude;
  return {
    first,
    second,
    sides,
    normalize,
    asymmetry: a === null || b === null || a + b === 0 ? null : (100 * Math.abs(a - b)) / (a + b),
  };
}

export const csv = (fields: string[], rows: (string | number | null)[][]) =>
  [
    fields.join(','),
    ...rows.map((row) =>
      row.map((v) => (typeof v === 'number' ? Number(v.toFixed(6)) : (v ?? ''))).join(','),
    ),
  ].join('\r\n');
