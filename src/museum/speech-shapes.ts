// Parametric prints and their moving highlights use the same 720 × 460 projection.
// Geometry is illustrative. Only the playback clock and the light level are signal-driven.
import type { Method } from './speech-dsp.ts';

type Print = { ink: string; light: string; layers: number };
export const prints: Record<Method, Print> = {
  sine: { ink: '#81e1f6', light: '#fff2c0', layers: 3 },
  atomic: { ink: '#ffb169', light: '#fff1bd', layers: 3 },
  mosaic: { ink: '#86d7c8', light: '#ffe7a1', layers: 1 },
  vocoder: { ink: '#ffad94', light: '#ffd9e7', layers: 11 },
  interrupted: { ink: '#b0b8ff', light: '#ffd6ef', layers: 1 },
  reversed: { ink: '#91e1ea', light: '#ffcc92', layers: 1 },
};
const { sin, cos, PI } = Math;
const turn = 2 * PI;
export const segments = 9;
export const columns = 24,
  rows = 13;
export function aperture(key: Method, u: number, v: number) {
  if (key === 'interrupted') return (u * segments) % 1 < 0.62;
  if (key === 'mosaic') return (u * columns) % 1 < 0.87 && ((v + 1) * rows * 0.5) % 1 < 0.83;
  return true;
}
export function project(key: Method, u: number, v: number, k: number): [number, number, number] {
  const a = u * turn,
    b = 2 * u - 1;
  switch (key) {
    case 'sine': {
      // Three sweeping formant ribbons.
      const t = 1.54 * a + 1.31 * k + 0.62 * v - 0.48;
      const envelope = 0.36 + 0.64 * sin(PI * u);
      return [
        360 + 250 * b + 14 * v,
        230 + envelope * (103 * sin(t) + 52 * (k - 1) + 9 * v) - 33 * b,
        cos(t),
      ];
    }
    case 'atomic': {
      // Three streams of grains winding into a single cluster.
      const t = 1.3 * a + (turn * k) / 3 + 0.32 * v;
      const r = 17 + 218 * u + v * (15 + 23 * u);
      const x = r * cos(t),
        y = 0.62 * r * sin(t) + v * 16;
      return [360 + x * 0.94 - y * 0.35, 230 + x * 0.35 + y * 0.94, cos(t + 0.9)];
    }
    case 'mosaic': {
      // Individual panes on a folded sheet.
      const x = 232 * b + 26 * v;
      const t = 1.08 * a - 0.94 * v;
      const y = 82 * v + 51 * sin(t) - 36 * b;
      return [360 + x, 230 + y, cos(t)];
    }
    case 'vocoder': {
      // A bank of resonant membranes in perspective.
      const i = k / 10 - 0.5;
      const r = 64 + 95 * (0.52 + 0.48 * cos(i * 8.5 + 0.85)) + 15 * v;
      const x = 331 * i + cos(a) * r * 0.41;
      const y = sin(a) * r * 0.91 - 99 * i + 29 * cos(a);
      return [360 + x + 0.22 * y, 230 + y, cos(a)];
    }
    case 'interrupted': {
      // The openings are part of the surface, not silent samples plotted in time.
      const t = a + 0.104 * v;
      const r = 170 + v * 40 + 18 * sin(a * 3 + 0.8 * v);
      const x = 1.16 * r * cos(t),
        y = r * 0.7 * sin(t) + 23 * cos(2 * a - v * 1.3);
      return [360 + 0.93 * x - 0.36 * y, 230 + 0.36 * x + 0.93 * y, sin(t - 0.4)];
    }
    case 'reversed': {
      // A continuous strand folds over itself, turning back through the crossing.
      const t = a + 0.47 * v;
      const x = 213 * cos(t) + 26 * v * cos(a * 3);
      const y = 107 * sin(2 * t + 0.31 * v) + 22 * v * sin(t);
      return [360 + x * 0.94 - y * 0.34, 230 + x * 0.34 + y * 0.94, sin(t)];
    }
  }
}
