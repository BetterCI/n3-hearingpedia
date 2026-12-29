// Every model is pure and uses a fixed sampling grid shared by both conditions.
// Numerical values are teaching choices unless the accompanying note cites a measurement.
export const range = <T>(n: number, fn: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => fn(i));
export { tau, gauss, clamp, mean, corr, random, gain, num } from '../studio/core.ts';
export type Local = `${string}|${string}`;
export type Locale = 0 | 1;
export const tr = (s: Local, l: Locale) => s.split('|')[l];
export type Control = {
  name: Local;
  min: number;
  max: number;
  step: number;
  a: number;
  b: number;
  unit: string;
  options?: Local[];
};
export const r = (
  name: Local,
  min: number,
  max: number,
  step: number,
  a: number,
  b: number,
  unit = '',
): Control => ({ name, min, max, step, a, b, unit });
export const c = (name: Local, options: Local[], a = 0, b = 1): Control => ({
  ...r(name, 0, options.length - 1, 1, a, b),
  options,
});
export type Measure = [label: Local, value: number, unit?: string];
export type Plot = { series: number[]; measures: Measure[]; mark?: number };
type Axis = [
  horizontal: Local,
  origin: number,
  step: number,
  vertical: Local,
  mode?: 'bar' | 'dot' | 'step',
  ticks?: string[],
];
export type Lab = {
  key: string;
  controls: Control[];
  task: Local;
  rule: Local;
  axis: Axis;
  run: (v: number[]) => Plot;
  audio?: 'speech' | 'tone';
};
export function lab(
  key: string,
  controls: Control[],
  task: Local,
  rule: Local,
  axis: Axis,
  run: Lab['run'],
  audio?: Lab['audio'],
): Lab {
  return { key, controls, task, rule, axis, run, audio };
}
export const plot = (series: number[], measures: Measure[], mark?: number): Plot => ({
  series,
  measures,
  mark,
});
export const initial = (m: Lab, side: 'a' | 'b') => m.controls.map((d) => d[side]);
export function settings(m: Lab, values: number[]) {
  if (
    values.length !== m.controls.length ||
    values.some((v, i) => {
      const { min, max, step } = m.controls[i],
        k = (v - min) / step;
      return !Number.isFinite(v) || v < min || v > max || Math.abs(k - Math.round(k)) > 1e-7;
    })
  )
    throw RangeError('Invalid controls: ' + m.key);
  return values;
}
export function decode(m: Lab, token: string | null, side: 'a' | 'b') {
  if (token && /^-?\d+(?:\.\d+)?(?:,-?\d+(?:\.\d+)?)*$/.test(token) && token.length < 90) {
    try {
      return settings(m, token.split(',').map(Number));
    } catch {
      /* fall back to the published pair */
    }
  }
  return initial(m, side);
}
export const peakIndex = (a: number[]) => a.indexOf(Math.max(...a));
export const log2 = Math.log2;
export const rad = (degrees: number) => (degrees * Math.PI) / 180;
export const time: Local = '时间 (ms)|Time (ms)';
export const freq: Local = '频率 (Hz)|Frequency (Hz)';
export const phase: Local = '相位 (°)|Phase (°)';
export const relative: Local = '相对响应|Relative response';

export const saturate = (x: number) => 1 / (1 + Math.exp(-x));
