import { clamp, db, fs, random, rms, signal, gate } from './studio/core.ts';
import { band, envelope } from './studio/dsp.ts';

export const size = 12;
export const indices = Array.from({ length: size }, (_, i) => i);
export const electrode = (i: number) => 'E' + (i + 1);
export interface Site {
  t: number;
  c: number;
  on: boolean;
}
export interface Program {
  sites: Site[];
  low: number;
  high: number;
  redistribute: boolean;
  mu: number;
}
export interface Interval {
  lo: number;
  hi: number;
}
export function baseline(): Program {
  return {
    sites: indices.map((i) => ({
      t: [20, 21, 23, 22, 20, 19, 21, 22, 24, 23, 21, 20][i],
      c: [71, 74, 75, 76, 74, 73, 76, 78, 80, 78, 75, 73][i],
      on: true,
    })),
    low: 200,
    high: 6000,
    redistribute: false,
    mu: 20,
  };
}
export function setLimit(s: Site, key: 't' | 'c', target: number, lock: boolean) {
  const next = Math.round(target);
  if (lock) {
    const shift = clamp(next - s[key], -s.t, 100 - s.c);
    s.t += shift;
    s.c += shift;
  } else if (key === 't') s.t = clamp(next, 0, s.c - 1);
  else s.c = clamp(next, s.t + 1, 100);
}
export function assign(p: Program): (Interval | null)[] {
  const n = p.redistribute ? p.sites.filter((s) => s.on).length : size;
  const edge = (i: number) => p.low * (p.high / p.low) ** (i / n);
  let rank = 0;
  return p.sites.map((s, i) => {
    if (!s.on) return null;
    const k = p.redistribute ? rank++ : i;
    return { lo: edge(k), hi: edge(k + 1) };
  });
}
export const places = assign(baseline()).map((b) => b!);
export const bandName = (r: Interval | null) =>
  r ? Math.round(r.lo) + '–' + Math.round(r.hi) + ' Hz' : '已关闭';
export function coverage(p: Program) {
  const ranges = assign(p);
  const active = p.sites.filter((s) => s.on);
  const span = ranges.reduce((sum, r) => sum + (r ? r.hi - r.lo : 0), 0);
  return {
    active: active.length,
    span,
    gap: Math.max(0, p.high - p.low - span),
    mean: active.length ? active.reduce((sum, s) => sum + s.c - s.t, 0) / active.length : null,
  };
}
// The relative envelope floor is a gate, not a constant stream at T during silence.
export function mapped(s: Site, relativeDB: number, mu: number) {
  if (!s.on || relativeDB < -50) return 0;
  const u = clamp((relativeDB + 50) / 50);
  return s.t + ((s.c - s.t) * Math.log1p(mu * u)) / Math.log1p(mu);
}
export function snapshot(a: Program, b: Program, input: number) {
  const rows = [
    'teaching_map,electrode,active,T_relative,C_relative,DR_relative,analysis_low_Hz,analysis_high_Hz,carrier_low_Hz,carrier_high_Hz,redistribute,mu,input_dB_relative,mapped_relative',
  ];
  [a, b].forEach((p, j) => {
    const ranges = assign(p);
    p.sites.forEach((s, i) => {
      const r = ranges[i],
        carrier = places[i];
      rows.push(
        [
          j ? 'B' : 'A',
          electrode(i),
          +s.on,
          s.t,
          s.c,
          s.c - s.t,
          r?.lo.toFixed(2) ?? '',
          r?.hi.toFixed(2) ?? '',
          carrier.lo.toFixed(2),
          carrier.hi.toFixed(2),
          +p.redistribute,
          p.mu,
          input,
          mapped(s, input, p.mu).toFixed(3),
        ].join(','),
      );
    });
  });
  return rows.join('\r\n');
}

export const binSize = fs / 100;
export function synthesize(x: Float32Array, p: Program) {
  const output = new Float32Array(x.length);
  const bins = Math.ceil(x.length / binSize);
  const raster = new Uint8Array(size * bins);
  const ranges = assign(p);
  for (let i = 0; i < size; i++) {
    const limits = ranges[i];
    if (!limits) continue;
    const env = envelope(band(x, limits.lo, limits.hi), 160);
    // Each place retains its noise and carrier band in both programs, even after deactivation.
    const rand = random(7301 + 37 * i);
    const noise = band(
      signal(x.length, () => rand() - 0.5),
      places[i].lo,
      places[i].hi,
    );
    const scale = 1 / Math.max(1e-8, rms(noise));
    const site = p.sites[i];
    for (let j = 0; j < x.length; j++) {
      const input = db(env[j] / 0.25);
      if (input < -50) continue;
      const v = mapped(site, input, p.mu);
      const k = i * bins + Math.floor(j / binSize);
      raster[k] = Math.max(raster[k], Math.round(v));
      // A purely acoustic rendering. Soften the gate over 3 dB, and keep a common scale across maps.
      output[j] += noise[j] * scale * clamp((input + 50) / 3) * 10 ** ((v - 100) / 35);
    }
  }
  let peak = 0;
  for (let i = 0; i < output.length; i++) {
    output[i] *= gate(i / fs, output.length / fs);
    peak = Math.max(peak, Math.abs(output[i]));
  }
  return { output, raster, bins, peak, rms: rms(output) };
}
export type Rendered = ReturnType<typeof synthesize>;
