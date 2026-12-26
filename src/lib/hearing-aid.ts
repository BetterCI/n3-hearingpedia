import { fs, tau, db, gain, rms, gate, sine, wave, clamp } from './studio/core.ts';
import { fft } from './studio/dsp.ts';

export const edges = [0, 375, 750, 1500, 3000, 5000, 8000];
export const channels = ['250', '500', '1k', '2k', '4k', '6k'];
export const frameSize = 512,
  hop = 128,
  bins = frameSize / 2 + 1;
const half = frameSize / 2,
  hzPerBin = fs / frameSize,
  step = (tau * hop) / frameSize;
const windowFn = Float64Array.from({ length: frameSize }, (_, i) =>
  Math.sin((Math.PI * (i + 0.5)) / frameSize),
);
const channelIndex = Uint8Array.from({ length: bins }, (_, k) => {
  const i = edges.findIndex((f) => f > k * hzPerBin);
  return i === -1 ? channels.length - 1 : i - 1;
});
export interface Channel {
  boost: number;
  knee: number;
  ratio: number;
}
export interface Program {
  bands: Channel[];
  compress: boolean;
  attack: number;
  release: number;
  lower: boolean;
  cutoff: number;
  factor: number;
}
export const presets = ['高频增益', '平直直通', '快速恢复', '慢速恢复', '高频压缩'];
export function program(index = 0): Program {
  const boosts =
    index === 0 ? [0, 2, 4, 7, 11, 14] : index === 2 || index === 3 ? [8, 8, 8, 8, 8, 8] : [0, 0, 0, 0, 0, 0];
  return {
    bands: boosts.map((boost) => ({ boost, knee: index === 0 ? -42 : -38, ratio: index === 0 ? 2 : 3 })),
    compress: [0, 2, 3].includes(index),
    attack: 10,
    release: index === 3 ? 500 : index === 2 ? 40 : 150,
    lower: index === 4,
    cutoff: 3000,
    factor: 2,
  };
}
export function stimulus(kind: 'level' | 'sweep') {
  if (kind === 'level')
    return wave(3, (t) => gate(t, 3) * sine(1000, t) * Math.SQRT2 * gain(t >= 1 && t < 2 ? -16 : -48));
  return wave(4, (t) => gate(t, 4) * 0.22 * Math.sin(tau * (250 * t + (7250 * t * t) / 8)));
}
export function steadyGain(level: number, b: Channel, compress: boolean) {
  return b.boost - (compress ? Math.max(0, level - b.knee) * (1 - 1 / b.ratio) : 0);
}
export function mappedFrequency(f: number, settings: Program) {
  return settings.lower && f > settings.cutoff
    ? settings.cutoff + (f - settings.cutoff) / settings.factor
    : f;
}
export interface Frame {
  time: number;
  input: number[];
  gains: number[];
}
export interface Analysis {
  output: Float32Array;
  frames: Frame[];
  before: Uint8Array;
  after: Uint8Array;
  inputRms: number;
  outputRms: number;
  inputPeak: number;
  outputPeak: number;
}
function transform(input: Float32Array, off: number, re: Float64Array, im: Float64Array) {
  for (let j = 0; j < frameSize; j++) {
    re[j] = (input[off + j] || 0) * windowFn[j];
    im[j] = 0;
  }
  fft(re, im);
}
function magnitude(re: Float64Array, im: Float64Array, k: number) {
  // One-sided bin power divided by the FFT length and the squared-window sum.
  return ((re[k] * re[k] + im[k] * im[k]) * (k === 0 || k === half ? 2 : 4)) / (frameSize * frameSize);
}
function pixel(power: number) {
  // Common colour scale from -85 to -15 dBFS per bin.
  return Math.round(255 * clamp((10 * Math.log10(Math.max(power, 1e-16)) + 85) / 70));
}

// A phase vocoder remaps bins above the crossover. The extra phase advance is
// measured from successive frames, not assumed to equal the FFT bin centre.
function frequencyLowerer(settings: Program) {
  const cut = settings.cutoff / hzPerBin;
  const last = new Float64Array(bins),
    phase = new Float64Array(bins);
  const real = new Float64Array(bins),
    imag = new Float64Array(bins);
  const binsOut = Uint16Array.from({ length: bins }, (_, k) =>
    Math.round(mappedFrequency(k * hzPerBin, settings) / hzPerBin),
  );
  let first = true;
  return (re: Float64Array, im: Float64Array) => {
    real.fill(0);
    imag.fill(0);
    let total = 0;
    for (let k = Math.floor(cut) + 1; k <= half; k++) {
      const angle = Math.atan2(im[k], re[k]);
      const expected = k * step;
      const residual = angle - last[k] - expected;
      const inst = expected + residual - tau * Math.round(residual / tau);
      last[k] = angle;
      const shift = (inst - cut * step) * (1 / settings.factor - 1);
      if (!first) phase[k] = (phase[k] + shift) % tau;
      // Re-centre the bin at the middle of the synthesis window.
      const j = Math.max(Math.floor(cut) + 1, binsOut[k]);
      const a = phase[k] + ((j - k) & 1) * Math.PI;
      const c = Math.cos(a),
        s = Math.sin(a);
      real[j] += re[k] * c - im[k] * s;
      imag[j] += im[k] * c + re[k] * s;
      total += magnitude(re, im, k);
    }
    first = false;
    let result = 0;
    for (let j = Math.floor(cut) + 1; j <= half; j++) result += magnitude(real, imag, j);
    const scale = Math.sqrt(total / Math.max(1e-20, result));
    for (let j = Math.floor(cut) + 1; j <= half; j++) {
      re[j] = real[j] * scale;
      im[j] = imag[j] * scale;
    }
  };
}

function peak(x: Float32Array) {
  let p = 0;
  for (const v of x) p = Math.max(p, Math.abs(v));
  return p;
}
export function processAudio(x: Float32Array, p: Program): Analysis {
  if (!x.length) throw new Error('Empty clip');
  const output = new Float32Array(x.length),
    frames: Frame[] = [];
  const count = Math.ceil(x.length / hop);
  const before = new Uint8Array(count * bins),
    after = new Uint8Array(count * bins);
  const re = new Float64Array(frameSize),
    im = new Float64Array(frameSize);
  const smoothed = p.bands.map((b) => b.boost);
  const speed = (ms: number) => 1 - Math.exp((-1000 * hop) / (fs * ms));
  const attack = speed(p.attack),
    release = speed(p.release);
  const remap = p.lower && p.factor > 1 ? frequencyLowerer(p) : undefined;
  // Four 75%-overlapping sine windows have a constant sum of squares of two.
  // Process the partial frames at both edges to preserve the clip duration.
  for (let off = hop - frameSize; off < x.length; off += hop) {
    const t = (off + half) / hop,
      report = t >= 0 && t < count;
    transform(x, off, re, im);
    const powers = p.bands.map(() => 0);
    for (let k = 0; k < bins; k++) {
      const power = magnitude(re, im, k);
      powers[channelIndex[k]] += power;
      if (report) before[t * bins + k] = pixel(power);
    }
    const input = powers.map((v) => db(Math.sqrt(v)));
    const multipliers = input.map((value, i) => {
      const target = steadyGain(value, p.bands[i], p.compress);
      smoothed[i] += (target - smoothed[i]) * (target < smoothed[i] ? attack : release);
      return gain(smoothed[i]);
    });
    if (report) frames.push({ time: (t * hop) / fs, input, gains: [...smoothed] });
    for (let k = 0; k < bins; k++) {
      const m = multipliers[channelIndex[k]];
      re[k] *= m;
      im[k] *= m;
    }
    remap?.(re, im);
    im[0] = im[half] = 0;
    for (let k = 1; k < half; k++) {
      re[frameSize - k] = re[k];
      im[frameSize - k] = -im[k];
    }
    fft(re, im, true);
    for (let j = Math.max(0, -off); j < Math.min(frameSize, x.length - off); j++) {
      output[j + off] += re[j] * windowFn[j] * 0.5;
    }
  }
  // Analyse the actual reconstructed audio rather than displaying the target mask.
  for (let i = 0; i < count; i++) {
    transform(output, i * hop - half, re, im);
    for (let k = 0; k < bins; k++) after[i * bins + k] = pixel(magnitude(re, im, k));
  }
  return {
    output,
    frames,
    before,
    after,
    inputRms: rms(x),
    outputRms: rms(output),
    inputPeak: peak(x),
    outputPeak: peak(output),
  };
}
export type PlaybackPair = Pick<Analysis,'inputRms'|'outputRms'|'inputPeak'|'outputPeak'|'output'>;
export function monitorGains(a: PlaybackPair, match: boolean) {
  const correction = match && a.outputRms > 1e-8 ? a.inputRms / a.outputRms : 1;
  // Shared headroom retains the A/B level difference when matching is off.
  const scale = Math.min(1, 0.2 / Math.max(a.inputPeak, a.outputPeak * correction, 1e-8));
  return [scale, scale * correction];
}
export function waveFile(x: Float32Array, scale: number) {
  const bytes = new ArrayBuffer(44 + 2 * x.length),
    view = new DataView(bytes);
  const write = (at: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i));
  };
  write(0, 'RIFF');
  view.setUint32(4, bytes.byteLength - 8, true);
  write(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, fs, true);
  view.setUint32(28, fs * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++)
    view.setInt16(44 + 2 * i, Math.round(clamp(x[i] * scale, -1, 1) * 32767), true);
  return bytes;
}
export function gainCSV(a: Analysis) {
  const heading = [
    'time_s',
    ...channels.map((c) => 'input_' + c + '_dBFS'),
    ...channels.map((c) => 'gain_' + c + '_dB'),
  ];
  return [
    heading.join(','),
    ...a.frames.map((f) => [f.time, ...f.input, ...f.gains].map((v) => v.toFixed(4)).join(',')),
  ].join('\r\n');
}
