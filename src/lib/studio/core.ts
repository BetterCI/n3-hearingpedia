// Studio models are deterministic and DOM-free. All synthesized tracks use 16 kHz.
export type Knob = [string, number, number, number, number, string?] | [string, string[], number];
export type Samples = ArrayLike<number>;
export type Series = Record<string, Samples>;
export interface Chart {
  title: string;
  x: string;
  lo: number;
  hi: number;
  series: Series;
  raster?: Samples[];
  y?: string;
  points?: boolean;
  positions?: number[][];
  bounds?: [number, number];
}
export type AudioTrack = Float32Array[];
export interface Result {
  plots: Chart[];
  note: string;
  audio?: Record<string, AudioTrack>;
  playbackGain?: number; // Fixed gain when comparing normalized stimuli, subject to the player peak limit.
  spatial?: number[][]; // Web Audio x,y,z coordinates for each source
}
export interface State {
  a: Float32Array;
  b: Float32Array;
  seed: number;
  pixels: Float32Array[];
  counts: number[][];
  path: number[];
}
export interface Spec {
  knobs: Knob[];
  run: (values: number[], state: State) => Result;
  speech?: 1 | 2;
}
export const fs = 16000,
  tau = 2 * Math.PI;
export const range = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i));
export const grid = (n: number, f: (x: number) => number) => range(n, (i) => f(i / Math.max(n - 1, 1)));
export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export const db = (x: number) => 20 * Math.log10(Math.max(1e-8, Math.abs(x)));
export const gain = (d: number) => 10 ** (d / 20);
export const num = (x: number, places = 2) => String(+x.toFixed(places));
export const gauss = (z: number) => Math.exp(-0.5 * z * z);
export function mean(a: Samples) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i];
  return s / a.length;
}
export function rms(a: Samples) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * a[i];
  return Math.sqrt(s / a.length);
}
export function corr(a: Samples, b: Samples) {
  let xy = 0,
    xx = 0,
    yy = 0;
  const ma = mean(a),
    mb = mean(b);
  for (let i = 0; i < a.length; i++) {
    const x = a[i] - ma,
      y = b[i] - mb;
    xy += x * y;
    xx += x * x;
    yy += y * y;
  }
  return xy / Math.max(1e-20, Math.sqrt(xx * yy));
}
export function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return (s + 0.5) / 4294967296;
  };
}
export function gaussian(seed: number) {
  const r = random(seed);
  return () => Math.sqrt(-2 * Math.log(r())) * Math.cos(tau * r());
}
export function chart(
  title: string,
  x: string,
  lo: number,
  hi: number,
  series: Series,
  bounds?: [number, number],
): Chart {
  return { title, x, lo, hi, series, bounds };
}
export function heat(title: string, x: string, hi: number, raster: Samples[], y: string): Chart {
  return { title, x, lo: 0, hi, raster, y, series: {} };
}
export function signal(n: number, f: (i: number) => number) {
  const a = new Float32Array(Math.round(n));
  for (let i = 0; i < a.length; i++) a[i] = f(i);
  return a;
}
export const wave = (duration: number, f: (t: number) => number) => signal(duration * fs, (i) => f(i / fs));
export const gate = (t: number, length: number, ramp = 0.008) =>
  0.5 - 0.5 * Math.cos(Math.PI * clamp(Math.min(t, length - t) / ramp));
export const sine = (f: number, t: number) => Math.sin(tau * f * t);
export function level(a: Float32Array, target = 1) {
  const scale = target / Math.max(1e-8, rms(a));
  return a.map((x) => x * scale);
}
export function outline(a: Float32Array, bins = 160) {
  return range(bins, (i) =>
    rms(a.subarray(Math.floor((i * a.length) / bins), Math.floor(((i + 1) * a.length) / bins))),
  );
}
export function initial(id: string, seed = 7): State {
  const pixels = Array.from(
    { length: id === 'strf' ? 12 : 64 },
    () => new Float32Array(id === 'strf' ? 20 : 96),
  );
  if (id === 'strf')
    pixels.forEach((row, j) =>
      row.forEach((_, i) => (row[i] = gauss((j - i * 0.58) / 1.2) - 0.55 * gauss((j - i * 0.58 - 3) / 1.3))),
    );
  if (id === 'paint') for (let j = 14; j < 64; j++) pixels[j].fill(1, 34, 58);
  return {
    a: new Float32Array(),
    b: new Float32Array(),
    seed,
    pixels,
    counts: [
      [18, 1, 1, 0],
      [0, 14, 5, 1],
      [1, 4, 14, 1],
      [0, 1, 2, 17],
    ],
    path: [210, 189, 165, 150, 136],
  };
}
export const defaults = (spec: Spec) => spec.knobs.map((k) => (k.length === 3 ? k[2] : k[4]));
