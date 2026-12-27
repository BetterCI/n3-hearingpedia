import { fs, gaussian, random, gate, gain, rms, signal, sine } from './studio/core.ts';
import { sets, type Trial } from './speech-in-noise.ts';

const slot = 17920,
  word = 25600,
  lead = 3200;
export const length = 3 * slot + lead * 2;
export const bankLength = 22 * slot + 6 * word;
const tokens = sets.digits + sets.zodiac;

export function checkBank(bank: Float32Array) {
  if (bank.length !== bankLength) throw Error('录音长度有误');
  for (let i = 0; i < 28; i++) {
    const start = i < 22 ? i * slot : 22 * slot + (i - 22) * word;
    const value = rms(bank.subarray(start, start + (i < 22 ? slot : word)));
    if (!(Math.abs(value - 0.06) < 0.001)) throw Error('录音电平有误');
  }
  return bank;
}

function background(bank: Float32Array, t: Trial) {
  const rand = random(t.noiseSeed);
  if (t.noise === 'babble') {
    const mix = new Float32Array(length);
    // Two speakers, two streams each. The recordings are already faded at the edges.
    for (let i = 0; i < 4; i++) {
      const size = i % 2 ? slot : word;
      for (let start = -Math.floor(rand() * size); start < length; start += size) {
        const from = i % 2 ? Math.floor(rand() * 22) * slot : 22 * slot + Math.floor(rand() * 6) * word;
        for (let k = Math.max(0, -start); k < size && k + start < length; k++) mix[k + start] += bank[from + k];
      }
    }
    return mix;
  }
  const noise = gaussian(t.noiseSeed);
  const shift = rand() * 2 * Math.PI;
  let y = 0;
  return signal(length, (i) => {
    y = 0.85 * y + noise();
    return t.noise === 'steady' ? y : y * (1 + 0.9 * Math.sin((8 * Math.PI * i) / fs + shift));
  });
}

export function render(bank: Float32Array, t: Trial) {
  const speech = new Float32Array(length);
  [...t.target].forEach((v, i) => {
    const p = tokens.indexOf(v) * slot;
    speech.set(bank.subarray(p, p + slot), lead + i * slot);
  });
  const masker = background(bank, t);
  // Match the two RMS values over the same three full slots, excluding noise-only flanks.
  const ratio = gain(t.snr);
  const noiseRms = 0.018 / Math.hypot(1, ratio);
  const speechGain = (noiseRms * ratio) / rms(speech.subarray(lead, -lead));
  const maskGain = noiseRms / rms(masker.subarray(lead, -lead));
  let peak = 0;
  for (let i = 0; i < length; i++) {
    speech[i] *= speechGain;
    masker[i] *= maskGain * gate(i / fs, (length - 1) / fs, 0.025);
    peak = Math.max(peak, Math.abs(speech[i]) + Math.abs(masker[i]));
  }
  const scale = Math.min(1, 0.2 / peak);
  return { speech, masker, scale, phase: t.phase };
}

export type Stimulus = ReturnType<typeof render>;
export type Layer = 'mix' | 'speech' | 'masker';
export function stereo(s: Stimulus, layer: Layer = 'mix') {
  return [0, 1].map((ear) => {
    const sign = ear === 1 && s.phase === 'inverted' ? -1 : 1;
    return signal(
      length,
      (i) => ((layer === 'masker' ? 0 : s.speech[i] * sign) + (layer === 'speech' ? 0 : s.masker[i])) * s.scale,
    );
  });
}

export function earCheck(ear: number) {
  return [0, 1].map((i) =>
    signal(fs * 0.55, (k) => (i === ear ? 0.024 * sine(500, k / fs) * gate(k / fs, 0.55, 0.04) : 0)),
  );
}
