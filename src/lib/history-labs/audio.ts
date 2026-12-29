// Deterministic teaching stimuli, never calibrated. Only loaded on a play request.
import { fs, tau, gaussian, signal, rms, gate, sine, gain, level } from '../studio/core.ts';
import { fft, vocode } from '../studio/dsp.ts';
import { checkBank } from '../speech-in-noise-audio.ts';
import { type Lab, rad, settings } from './core.ts';
import { cut, toneWeights } from './perception.ts';
import { dips } from './responses.ts';
import { geometry } from './hearing.ts';

export const rate = fs;
export function readWord(wav: ArrayBuffer) {
  const view = new DataView(wav);
  if (
    view.getUint32(0) !== 0x52494646 ||
    view.getUint32(8) !== 0x57415645 ||
    view.getUint16(20, true) !== 1 ||
    view.getUint16(22, true) !== 1 ||
    view.getUint32(24, true) !== fs ||
    view.getUint16(34, true) !== 16
  )
    throw Error('Unexpected audio format');
  let off = 12;
  while (off + 8 <= wav.byteLength) {
    const size = view.getUint32(off + 4, true);
    if (view.getUint32(off) === 0x64617461) {
      if (size > 2000000 || off + 8 + size > wav.byteLength) throw Error('Invalid bank');
      const bank = checkBank(signal(size / 2, (i) => view.getInt16(off + 8 + 2 * i, true) / 32768));
      const start = 22 * 17920 + 0.08 * fs;
      return bank.slice(start, start + 0.96 * fs);
    }
    off += 8 + size + (size % 2);
  }
  throw Error('No PCM data');
}
const sound = (seconds: number, fn: (t: number, i: number) => number) =>
  signal(seconds * fs, (i) => fn(i / fs, i));
function noiseBand(test: (hz: number) => boolean) {
  const n = 32768,
    rng = gaussian(57),
    re = new Float64Array(n),
    im = new Float64Array(n);
  for (let i = 1; i < n / 2; i++)
    if (test((i * fs) / n)) {
      re[i] = re[n - i] = rng();
      im[i] = rng();
      im[n - i] = -im[i];
    }
  fft(re, im, true);
  return level(Float32Array.from(re.subarray(0, fs * 1.5)), 0.1);
}
function pair(fn: (part: number, t: number) => number) {
  return sound(1.45, (t) => {
    const second = t >= 0.8;
    const u = t - (second ? 0.8 : 0);
    return u < 0.65 ? gate(u, 0.65, 0.025) * fn(+second, u) : 0;
  });
}
function synth(lab: Lab, [a, b, c]: number[], word?: Float32Array) {
  const rng = gaussian(170);
  if (lab.audio === 'speech') {
    if (!word || word.length !== 0.96 * fs) throw Error('Speech unavailable');
    const noise = level(
      signal(word.length, () => rng()),
      rms(word),
    );
    switch (lab.key) {
      case 'redundancy-miller-1950':
        return [
          word.map((x, i) => {
            if (cut((i * 1000) / fs, a, b)) return x;
            return c === 0 ? 0 : noise[i] + (c === 1 ? x : 0);
          }),
        ];
      case 'ai-warren':
        return [
          word.map((x, i) =>
            (1000 * i) / fs >= c - b / 2 && (1000 * i) / fs < c + b / 2
              ? [0, noise[i], 0.11 * sine(800, i / fs)][a]
              : x,
          ),
        ];
      case 'festen-1990':
        return [word.map((x, i) => (x * c) / 100 + noise[i] * dips(i / fs, a))];
      case 'temporal-resolution-speech':
        return [vocode(word, a, b, 1, 200, 6000, 0, 41).y];
    }
  }
  switch (lab.key) {
    case 'jeffress-masking-1952': {
      const noise = level(
        signal(1.2 * fs, () => rng()),
        1,
      );
      return [0, 1].map((side) =>
        noise.map(
          (v, i) =>
            (a && side ? -v : v) + Math.SQRT2 * gain(c) * Math.sin((tau * 500 * i) / fs + side * rad(b)),
        ),
      );
    }
    case 'zwicker-band1957':
      return [noiseBand((f) => Math.abs(f - 1000) <= a / 2)];
    case 'ai-shepard': {
      const spectra = [toneWeights(a), toneWeights(a + b)];
      return [pair((s, t) => spectra[s].reduce((v, [f, g]) => v + g * sine(f, t), 0))];
    }
    case 'zwicker-after1964':
      return [noiseBand((f) => f <= 6500 && Math.abs(Math.log2(f / a)) >= b / 2)];
    case 'temporal-resolution-viemeister':
      return [sound(b / 1000, (t) => rng() * (1 + (c / 100) * sine(a, t)))];
    case 'yost-dye-1988':
      return [-1, 1].map((side) => pair((s, t) => sine(b, t) * gain((side * (a + s * c)) / 2)));
    case 'brungart-near-1999': {
      const { left, right } = geometry(b, a);
      const src = noiseBand((f) => f > 180 && f < 3000);
      return [left, right].map((distance) => {
        const k = (fs * distance) / 343,
          j = Math.floor(k),
          w = k - j;
        return src.map((_, i) => ((1 - w) * (src[i - j] || 0) + w * (src[i - j - 1] || 0)) / distance);
      });
    }
    default:
      throw Error('Unsupported stimulus');
  }
}
export function stimulus(lab: Lab, v: number[], word?: Float32Array, original = false) {
  const channels = original && word ? [word] : synth(lab, settings(lab, v), word);
  const n = channels[0].length;
  let peak = 0;
  for (const a of channels) for (const x of a) peak = Math.max(peak, Math.abs(x));
  if (!Number.isFinite(peak) || !peak) throw Error('No signal');
  // Common gain preserves interaural and within-pair ratios. Reserve headroom for transients.
  const scale = Math.min(0.14 / peak, 0.022 / Math.max(...channels.map(rms)));
  return channels.map((a) => a.map((v, i) => v * scale * gate(i / fs, (n - 1) / fs, 0.01)));
}
