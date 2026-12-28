// Parametric prints and their moving highlights use the same 720 × 460 projection.
// Geometry is illustrative. Only the playback clock and the light level are signal-driven.
import type { Method } from './speech-dsp.ts';

export const worldKeys = [
  'quilt',
  'jitter',
  'rain',
  'crowd',
  'model',
  'repeat',
  'spectrum',
  'impact',
  'room',
  'rolling',
] as const;
export type WorldKey = (typeof worldKeys)[number];
export type Shape = Method | WorldKey;
type Print = { ink: string; light: string; layers: number };
export const prints: Record<Shape, Print> = {
  quilt: { ink: '#d293ff', light: '#ffce86', layers: 1 },
  jitter: { ink: '#90e8ff', light: '#ff9bba', layers: 9 },
  rain: { ink: '#7abbff', light: '#93ffe2', layers: 6 },
  crowd: { ink: '#ffd788', light: '#ff978d', layers: 2 },
  model: { ink: '#76e2c7', light: '#f0ffb5', layers: 1 },
  repeat: { ink: '#77c8ff', light: '#d698ff', layers: 5 },
  spectrum: { ink: '#b298ff', light: '#ffb391', layers: 3 },
  impact: { ink: '#ff995f', light: '#ffec98', layers: 6 },
  room: { ink: '#a2afff', light: '#92f5ed', layers: 8 },
  rolling: { ink: '#7cffe7', light: '#ffbc76', layers: 3 },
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
export function aperture(key: Shape, u: number, v: number) {
  if (key === 'quilt') return (u * 10) % 1 < 0.93 && ((v + 1) * 3.5) % 1 < 0.92;
  if (key === 'model') return (u * 40) % 1 < 0.82;
  if (key === 'interrupted') return (u * segments) % 1 < 0.62;
  if (key === 'mosaic') return (u * columns) % 1 < 0.87 && ((v + 1) * rows * 0.5) % 1 < 0.83;
  return true;
}
export function project(key: Shape, u: number, v: number, k: number): [number, number, number] {
  const a = u * turn,
    b = 2 * u - 1;
  switch (key) {
    case 'quilt': {
      const i = Math.floor(u * 10),
        j = Math.floor((v + 1) * 3.5);
      const y = 119 * v + 30 * sin(5 * u + v * 1.2) + 22 * cos(i * 7 + j * 3) - 24 * b;
      return [360 + 202 * b + 52 * v, 230 + y, cos(i * 68 + j * 18)];
    }
    case 'jitter': {
      const f = (k - 4) / 4,
        t = 1.1 * a + f * (1.5 + u) + 0.21 * v + 0.21 * sin(12 * k);
      return [360 + 244 * b + 13 * f, 230 + 35 * b + 67 * f + sin(t) * (85 + 20 * cos(a)) + 7 * v, cos(t)];
    }
    case 'rain': {
      const r = 18 + k * 32 + v * (3 + k * 1.15) + 4 * sin(4 * a);
      return [
        360 + 1.36 * r * cos(a) + 14 * k - 42,
        230 + r * sin(a) * 0.6 + 12 * k - 22 + 14 * cos(a) - 51 * Math.exp(-k),
        sin(a + 1),
      ];
    }
    case 'crowd': {
      const dir = 2 * k - 1,
        t = a + 0.14 * v,
        r = 113 + 26 * v + 14 * sin(7 * t + v);
      const x = 1.02 * r * cos(t),
        y = r * sin(t);
      return [360 + dir * (108 + x + 0.3 * y), 230 + dir * (y - 26), sin(t + 1.9)];
    }
    case 'model': {
      const t = (PI * v) / 2;
      const radius = 161 + 23 * cos(3 * a + 5 * t) + 17 * cos(8 * t - 2 * a);
      const x = radius * cos(t) * cos(a),
        y = radius * sin(t);
      return [360 + 1.18 * x + 0.47 * y, 230 + 0.24 * x - 0.96 * y, cos(t) * sin(a)];
    }
    case 'repeat': {
      const j = k - 2,
        t = a + 0.36 * v,
        r = 67 + 20 * sin(3 * t) + 6 * v;
      return [360 + j * 83 + r * cos(t) * 0.86 + 15 * v, 230 - j * 29 + r * sin(t) * 1.18, cos(t - 0.5)];
    }
    case 'spectrum': {
      const t = a + 0.36 * v,
        r = 148 + 34 * v;
      return [
        360 + 1.38 * r * cos(t) + 15 * (k - 1),
        230 + 35 * cos(t) + 0.34 * r * sin(t) + 79 * (k - 1),
        sin(t),
      ];
    }
    case 'impact': {
      const r = 28 + 33 * k + (6 + k) * v + 12 * cos(5 * a + 2 * u * PI + 0.5 * k);
      const x = r * cos(a),
        y = 0.66 * r * sin(a) + 19 * sin(3 * a + k);
      return [360 + 1.18 * x + 0.25 * y, 230 - 0.25 * x + 0.98 * y, cos(3 * a + k)];
    }
    case 'room': {
      const cube = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), 0.42);
      const r = 39 + 16 * k + v * 4,
        t = a + 0.082 * k;
      const x = cube(cos(t)) * r,
        y = cube(sin(t)) * r;
      return [360 + 1.14 * x - 16 * k + 82, 230 + 0.81 * y - 0.21 * x + k * 5 - 31, cos(a + 0.5 * k)];
    }
    case 'rolling': {
      if (k === 0) {
        const r = 77 + 24 * v,
          t = a + 0.26 * v;
        return [406 + r * cos(t) + 25 * sin(t * 2) * v, 181 + r * sin(t), cos(t)];
      }
      return [360 + b * 250, 314 - 36 * b + 18 * sin(2 * a + v) + 20 * v + (k - 1.5) * 36, cos(2 * a + v)];
    }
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
