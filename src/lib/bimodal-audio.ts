import { fs, gain, level, signal, gate } from './studio/core.ts';
import { vocode, frame } from './studio/dsp.ts';
import { divideSpeech } from './spatial-hearing.ts';
import { render } from './speech-in-noise-audio.ts';
import { shadow, edges, type Settings, type Token, type Path } from './bimodal-ci.ts';

export const routes = {
  ci: ['ciL', null],
  ciRight: [null, 'ciR'],
  ha: [null, 'haR'],
  bimodal: ['ciL', 'haR'],
  bilateral: ['ciL', 'ciR'],
  original: ['inputL', 'inputR'],
} as const;
export type Key = 'ciL' | 'ciR' | 'haR' | 'inputL' | 'inputR';
export const keys: Key[] = ['ciL', 'ciR', 'haR', 'inputL', 'inputR'];
export type Tracks = Record<Key, Float32Array>;
export const cols = 240,
  bins = 64;
export type Scene = { tracks: Tracks; images?: Record<Key, Uint8Array> };
export function inputs(bank: Float32Array, t: Token, p: Settings) {
  const mix = render(bank, {
    target: t.target,
    noiseSeed: t.seed,
    phase: 'same',
    snr: p.noise === 'quiet' ? 0 : p.snr,
    noise: p.noise === 'quiet' ? 'steady' : p.noise,
  });
  return shadow(p.angle).map((loss) => {
    const g = p.noise === 'quiet' ? 0 : gain(-loss);
    return signal(mix.speech.length, (i) => mix.speech[i] + mix.masker[i] * g);
  });
}
export function relative(x: Float32Array, ear: 0 | 1, p: Settings) {
  const direction = ear ? 1 : -1;
  const offset = Math.round((Math.max(0, direction * p.delay) * fs) / 1000);
  const amplitude = gain(Math.min(0, direction * p.balance));
  const y = new Float32Array(x.length + Math.round(fs * 0.012));
  for (let j = 0; j < x.length; j++) y[j + offset] = x[j] * amplitude;
  return y;
}
// All paths share the same peak limiter. Switching devices never changes the
// signal in an ear whose path is unchanged.
export function processPair(left: Float32Array, right: Float32Array, p: Settings): Tracks {
  const match = (x: Float32Array) => level(x, 0.014);
  const ci = (x: Float32Array, shift: number, seed: number) =>
    vocode(x, p.bands, 160, 1, edges[0], edges[1], shift, seed).y;
  const prepare = (x: Float32Array, ear: 0 | 1) => relative(match(x), ear, p);
  const raw = (x: Float32Array) => relative(match(x), 0, { ...p, delay: 0, balance: 0 });
  const tracks = {
    ciL: prepare(ci(left, 0, 7), 0),
    ciR: prepare(ci(right, p.shift, 219), 1),
    haR: prepare(divideSpeech(right, p.cutoff).lo, 1),
    inputL: raw(left),
    inputR: raw(right),
  };
  let peak = 0.2;
  for (const key of keys) for (const sample of tracks[key]) peak = Math.max(peak, Math.abs(sample));
  for (const key of keys) {
    const x = tracks[key],
      g = 0.2 / peak;
    for (let j = 0; j < x.length; j++) x[j] *= g * gate(j / fs, (x.length - 1) / fs, 0.004);
  }
  return tracks;
}
export function stereo(scene: Scene, path: Path) {
  return routes[path].map((key) => (key ? scene.tracks[key] : new Float32Array(scene.tracks.ciL.length)));
}
function image(x: Float32Array) {
  const data = new Uint8Array(cols * bins);
  for (let i = 0; i < cols; i++) {
    const { mag } = frame(x, Math.floor(((i + 0.5) * x.length) / cols) - 128, 256);
    for (let k = 0; k < bins; k++) {
      const db = 20 * Math.log10(Math.max(1e-8, Math.max(mag[2 * k], mag[2 * k + 1]) / 64));
      data[k * cols + i] = Math.round(Math.max(0, Math.min(255, ((db + 85) * 255) / 62)));
    }
  }
  return data;
}
export function generate(bank: Float32Array, token: Token, p: Settings, plots: boolean): Scene {
  const [left, right] = inputs(bank, token, p),
    tracks = processPair(left, right, p);
  const images = plots
    ? (Object.fromEntries(keys.map((k) => [k, image(tracks[k])])) as Record<Key, Uint8Array>)
    : undefined;
  return { tracks, images };
}
