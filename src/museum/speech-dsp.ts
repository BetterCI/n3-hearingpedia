// Signal-processing demonstrations, not research-grade replications.
import { fs, rms, random, gate } from '../lib/studio/core.ts';
import { band, vocode } from '../lib/studio/dsp.ts';
import { replica, type Input } from './sound.ts';

export const boundaries = [
  100, 200, 300, 400, 510, 630, 770, 920, 1080, 1270, 1480, 1720, 2000, 2320, 2700, 3150, 3700, 4400,
];
export const methods = ['sine', 'atomic', 'mosaic', 'vocoder', 'interrupted', 'reversed'] as const;
export type Method = (typeof methods)[number];
export type Version = Method | 'original';
export const settings: Record<Method, number[]> = {
  sine: [1, 2, 3],
  atomic: [1, 3, 6],
  mosaic: [20, 80, 160],
  vocoder: [2, 4, 8],
  interrupted: [2, 6, 12],
  reversed: [30, 80, 160],
};
export const defaults: Record<Method, number> = {
  sine: 3,
  atomic: 3,
  mosaic: 80,
  vocoder: 4,
  interrupted: 6,
  reversed: 80,
};

// MATLAB renders the atomic versions offline from the same six recordings.
// Never silently substitute an unprocessed clip if a rendition is missing.
type SpeechInput = Input & { atomicChannels?: number };
export function atomicKey(key: string, count = defaults.atomic) {
  if (!settings.atomic.includes(count)) throw Error('Unknown atomic selection');
  return key + '-atomic-' + count;
}

export function blocks(x: Float32Array, noise: Float32Array, size: number) {
  // Restore each tile's RMS after shaping the two edges. No gain is inferred from neighbouring tiles.
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i += size) {
    const n = Math.min(size, x.length - i);
    const fade = Math.min(0.005, (n - 1) / (2 * fs));
    if (n <= 2) continue;
    for (let j = 0; j < n; j++) out[i + j] = noise[i + j] * gate(j / fs, (n - 1) / fs, fade);
    const tile = out.subarray(i, i + n);
    const gain = rms(x.subarray(i, i + n)) / Math.max(rms(tile), 1e-10);
    for (let j = 0; j < n; j++) tile[j] *= gain;
  }
  return out;
}
export function mosaic(x: Float32Array, ms: number) {
  const rng = random(319),
    y = new Float32Array(x.length);
  for (let k = 1; k < boundaries.length; k++) {
    const lo = boundaries[k - 1],
      hi = boundaries[k];
    const noise = band(
      Float32Array.from({ length: x.length }, () => rng() - 0.5),
      lo,
      hi,
    );
    const tiles = blocks(band(x, lo, hi), noise, Math.round((ms * fs) / 1000));
    for (let j = 0; j < y.length; j++) y[j] += tiles[j];
  }
  return y;
}
export function interrupted(x: Float32Array, hz: number) {
  const half = 0.5 / hz;
  return x.map((v, j) => v * gate((j / fs) % (2 * half), half, 0.003));
}
export function reversed(x: Float32Array, ms: number) {
  const n = Math.round((fs * ms) / 1000);
  return x.map((_, j) => {
    const left = j - (j % n),
      end = Math.min(left + n, x.length);
    return x[end - 1 - (j % n)] * gate((j - left) / fs, (end - left - 1) / fs, 0.002);
  });
}

export function transform(input: SpeechInput, kind: Version, p = kind === 'original' ? 0 : defaults[kind]) {
  if (kind !== 'original' && !settings[kind].includes(p)) throw Error('Unknown speech setting');
  const x = input.clip;
  switch (kind) {
    case 'original':
      return x;
    case 'sine':
      return replica(input, p);
    case 'atomic':
      if (input.atomicChannels !== p) throw Error('AtomicSound12 output required');
      return x;
    case 'mosaic':
      return mosaic(x, p);
    case 'vocoder':
      return vocode(x, p, 64, 1, 150, 6000, 0, 735).y;
    case 'interrupted':
      return interrupted(x, p);
    case 'reversed':
      return reversed(x, p);
  }
}
export function speechSignal(input: SpeechInput, kind: Version, p?: number) {
  const y = transform(input, kind, p).map((v, i, a) => v * gate(i / fs, (a.length - 1) / fs, 0.008));
  const peak = y.reduce((a, x) => Math.max(a, Math.abs(x)), 0);
  if (!Number.isFinite(peak) || peak < 1e-9) throw Error('Invalid speech signal');
  const gain = Math.min(0.073 / rms(y), 0.72 / peak);
  return y.map((v) => v * gain);
}
