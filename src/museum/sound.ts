import { clamp, fs, gate, gain, level, random, rms, sine, tau } from '../lib/studio/core.ts';
import { fft } from '../lib/studio/dsp.ts';
import type { ID } from './catalog.ts';
export { fs };
export type Pair = [Float32Array, Float32Array];
export type Input = { clip: Float32Array; tracks?: number[][]; en: boolean; parallel?: boolean };
export type Routing = 'stereo' | 'left' | 'right' | 'swap';
export const frames = (s: number) => Math.round(fs * s);
export const note = (n: number) => 261.625565 * 2 ** (n / 12);
export const major = [0, 2, 4, 5, 7, 9, 11, 12];
export const scaleNote = (k: number, side: number, mode: number) => {
  const n = k % 8;
  const reverse = mode === 1 ? +(n < 4) : mode === 2 ? 0 : k % 2;
  return major[reverse ^ side ? 7 - n : n];
};
export const phaseTurn = (f: number, c: number) => tau * clamp(0.5 + (f - c) / (0.12 * c));
export const patchCentre = (en: boolean, parallel = false) =>
  parallel ? (en ? 1.65 : 0.85) : en ? 1.1 : 0.36;
export const pairSlot = (input?: Input) => (input?.parallel ? 0.32 : input?.en ? 0.6 : 0.32);
export const burstTimes = [0.8, 1.8, 2.8];
export const crossing = 1.6;
export const knockTimes = [0.5, 1.5, 2.5];
// Values in dial units. A null entry means that the quantity is absent
// (e.g. no target for an SNR), distinct from a physical value of zero.
const fixed: Partial<Record<ID, Partial<Record<number, number | null>>>> = {
  continuity: { 3: null }, restoration: { 3: null }, stream: { 2: null },
  huggins: { 1: null }, beats: { 2: 0 }, bmld: { 2: null },
  mcgurk: { 2: null }, vent: { 1: null }, bounce: { 1: null },
  phantom: { 2: 1 }, song: { 1: 1 }, verbal: { 1: 1 }, sine: { 1: null },
  precedence: { 1: 0, 2: 115 }, pan: { 2: 0 }, salt: { 2: 240 }, motion: { 2: 0 },
};
export const fixedParameter = (id: ID, m: number) => fixed[id]?.[m];
export function stimulusParameter(id: ID, p: number, m: number) {
  const value = fixedParameter(id, m);
  return value === undefined ? p : value;
}
export const stepTime = (p: number, m: number) => (fixedParameter('salt', m) ?? p) / 1000;
export const echoLag = (p: number, m: number) => (fixedParameter('precedence', m) ?? p) / 1000;
const blank = (s: number) => new Float32Array(frames(s));

// All channels use one 16 kHz source clock, including both AV conditions.
// Web Audio resamples the single stereo AudioBuffer at the hardware rate.
function add(a: Float32Array, at: number, d: number, fn: (t: number, i: number) => number, ramp = 0.008) {
  const start = frames(at),
    n = Math.min(frames(d), a.length - start);
  for (let i = 0; i < n; i++) a[start + i] += fn(i / fs, i) * gate(i / fs, (n - 1) / fs, ramp);
}
function tone(a: Float32Array, at: number, d: number, f: number, amp = 1, ramp = 0.008) {
  add(a, at, d, (t) => amp * sine(f, t), ramp);
}
function place(a: Float32Array, at: number, b: Float32Array) {
  add(a, at, b.length / fs, (_, i) => b[i], 0.005);
}
function spectrum(a: Float32Array, at: number, d: number, base: number, single: boolean) {
  for (let k = -4; k <= 5; k++) {
    const f = base * 2 ** k;
    if (f < 32 || f > 7000 || (single && k !== 1)) continue;
    tone(a, at, d, f, single ? 0.85 : Math.exp((-0.5 * Math.log2(f / 600) ** 2) / 0.81) * 0.65, 0.025);
  }
}
// Equal DFT magnitudes in both channels, conjugate bins for a real signal.
export function phaseNoise(p: number, shared: boolean) {
  const n = 32768,
    rng = random(2483);
  const make = (side: number) => {
    const re = new Float64Array(n),
      im = new Float64Array(n);
    for (let i = 1; i < n / 2; i++) {
      const f = (fs * i) / n;
      if (f < 80 || f > 3000) continue;
      const theta = phases[i] + (side && !shared ? phaseTurn(f, p) : 0);
      re[n - i] = re[i] = Math.cos(theta);
      im[n - i] = -(im[i] = Math.sin(theta));
    }
    fft(re, im, true);
    return Float32Array.from(re, (v) => v * 120);
  };
  const phases = Float64Array.from({ length: n / 2 }, () => tau * rng());
  return [make(0), make(1)] as Pair;
}
function band(seed: number, c = 650, w = 0.94) {
  const rng = random(seed),
    a = 2 * w * Math.cos((tau * c) / fs);
  let u = 0,
    v = 0;
  return () => {
    const y = rng() - 0.5 + a * u - w * w * v;
    v = u;
    u = y;
    return y;
  };
}
function material(fn: () => number, d: number, amp: number) {
  return level(blank(d).map(fn), amp);
}
export function replica(input: Input, p: number) {
  const x = input.clip,
    tracks = input.tracks!,
    a = new Float32Array(x.length);
  // Estimate each band envelope by complex demodulation at the local formant.
  for (const row of tracks.slice(0, p)) {
    const amp = row.map((f, j) => {
      let re = 0,
        im = 0;
      for (let i = -120; i < 120; i++) {
        const v = (x[80 * j + i] || 0) * (0.5 + 0.5 * Math.cos((Math.PI * i) / 120));
        re += v * Math.cos((tau * f * i) / fs);
        im += v * sine(f, i / fs);
      }
      return Math.sqrt(Math.hypot(re, im) * rms(x.subarray(j * 80, j * 80 + 80)) || 0);
    });
    let phase = 0;
    const interp = (r: number[], k: number, v: number) => r[k] * (1 - v) + (r[k + 1] ?? r[k]) * v;
    for (let i = 0; i < x.length; i++) {
      const k = Math.floor(i / 80),
        v = (i % 80) / 80;
      phase += (tau * interp(row, k, v)) / fs;
      a[i] += interp(amp, k, v) * Math.sin(phase);
    }
  }
  return level(a, 0.35);
}
function words(id: ID, p: number, m: number, input: Input): Pair {
  const { en, clip } = input,
    x = level(clip, 0.35),
    d = x.length / fs;
  if (id === 'restoration') {
    const a = x.slice(),
      noise = material(band(93, en ? 4500 : 3900, 0.6), d, 0.44);
    for (let i = 0; i < a.length; i++) {
      const mask = gate(i / fs - patchCentre(en, input.parallel) + p / 2000, p / 1000, 0.004);
      if (m < 2) a[i] *= 1 - mask;
      if (m === 0 || m === 2) a[i] += noise[i] * mask;
    }
    const y = blank(d * 2 + 0.82);
    for (const at of [0.2, d + 0.6]) place(y, at, a);
    return [y, y];
  }
  if (id === 'sine') {
    const a = blank(m === 2 ? d * 2 + 0.8 : d + 0.4);
    if (m !== 0) place(a, 0.15, x);
    if (m !== 1) place(a, m === 2 ? d + 0.6 : 0.15, replica(input, p));
    return [a, a];
  }
  if (id === 'phantom') {
    const units = (
      input.parallel
        ? en
          ? [
              [0, 0.29],
              [0.29, 0.53],
            ]
          : [
              [0, 0.22],
              [0.22, 0.48],
            ]
        : en
          ? [
              [0.76, 1.03],
              [1.04, 1.63],
            ]
          : [
              [0, 0.3],
              [0.3, 0.603],
            ]
    ).map(([s, e]) => x.slice(frames(s), frames(e)));
    const slot = pairSlot(input),
      n = 2 * p;
    const make = (ear: number) => {
      const y = blank(n * slot + 0.2);
      for (let i = 0; i < n; i++) place(y, 0.1 + i * slot, units[(i + (m === 1 ? 0 : ear)) % 2]);
      return y;
    };
    return [make(0), make(1)];
  }
  const unit =
    id === 'song' || input.parallel
      ? x
      : en
        ? x.slice(frames(0.765), frames(1.03))
        : x.slice(frames(0.3), frames(0.61));
  const dt = unit.length / fs + (id === 'song' ? 0.25 : m === 2 ? 0.36 : 0.025);
  const count = p,
    y = blank(dt * count + 0.2);
  for (let i = 0; i < count; i++) {
    // Matched count and duration. Extra fades slightly change energy. Vary the internal temporal order on intervening copies only.
    if (id === 'song' && m === 2 && i > 0 && i < count - 1) {
      const offset = Math.floor(unit.length * [0.48, 0.28, 0.71][(i - 1) % 3]);
      place(y, 0.1 + dt * i, unit.subarray(offset));
      place(y, 0.1 + dt * i + (unit.length - offset) / fs, unit.subarray(0, offset));
    } else place(y, 0.1 + dt * i, unit);
  }
  return [y, y];
}
export function render(id: ID, p: number, m = 0, input?: Input): Pair {
  p = fixedParameter(id, m) ?? p;
  let a: Float32Array, b: Float32Array | undefined;
  const rng = random(617);
  switch (id) {
    case 'shepard': {
      const dt = p / 1000;
      a = blank(dt * 24);
      for (let i = 0; i < 24; i++)
        spectrum(a, i * dt, dt - 0.01, note(((m === 2 ? -i : i) + 24) % 12) / 2, m === 1);
      break;
    }
    case 'risset': {
      a = blank(3 * p);
      const rate = (Math.LN2 * (m === 2 ? -1 : 1)) / p;
      for (let i = 0; i < a.length; i++) {
        const t = i / fs,
          u = m === 1 ? t % p : t,
          exp = Math.exp(rate * u);
        // Integrate instantaneous frequency analytically. Each partial
        // traverses the whole range with no phase reset at octave boundaries.
        for (let k = m === 1 ? 1 : -6; k <= (m === 1 ? 1 : 8); k++) {
          const f = 160 * 2 ** k * exp;
          if (f < 30 || f > 7150) continue;
          const amp = m === 1 ? gate(u, p, 0.022) : Math.exp(-0.5 * (Math.log2(f / 560) / 0.76) ** 2);
          a[i] += 0.63 * amp * Math.sin((tau * 160 * 2 ** k * (exp - 1)) / rate);
        }
      }
      break;
    }
    case 'tritone': {
      a = blank(2);
      for (let i = 0; i < 2; i++)
        spectrum(
          a,
          0.15 + i * 0.88,
          0.68,
          note((p + (m === 2 ? 1 - i : i) * (m === 1 ? 1 : 6)) % 12) / 2,
          false,
        );
      break;
    }
    case 'continuity': {
      a = blank(3.6);
      const noise = material(band(13, 650, 0.96), 3.6, 0.68);
      for (let i = 0; i < a.length; i++) {
        const t = i / fs,
          g = gate((t % 0.9) - 0.45 + p / 2000, p / 1000, 0.005);
        a[i] = 0.32 * sine(650, t) * (m < 2 ? 1 - g : 1) + (m === 0 || m === 2 ? g * noise[i] : 0);
      }
      break;
    }
    case 'residue': {
      a = blank(3.8);
      for (const t of [0.1, 2]) {
        tone(a, t, 0.68, p, 0.7);
        for (let k = m === 1 ? 1 : 2; k <= (m === 2 ? 2 : 7); k++)
          tone(a, t + 0.85, 0.78, k * p, m === 2 ? 0.7 : 0.28);
      }
      break;
    }
    case 'stream': {
      const dt = m === 1 ? 0.215 : 0.105;
      a = blank(72 * dt);
      for (let i = 0; i < 72; i++)
        if (i % 4 !== 3 && (m !== 2 || i % 4 !== 1))
          tone(a, i * dt, 0.084, 400 * 2 ** (i % 4 === 1 ? p / 12 : 0), 0.72);
      break;
    }
    case 'octave':
    case 'scale': {
      const dt = p / 1000;
      function lane(side: number) {
        const y = blank(16 * dt);
        for (let i = 0; i < 16; i++) {
          const f =
            id === 'scale'
              ? note(scaleNote(i, side, m))
              : 400 * 2 ** (m === 2 ? side : (i + (m === 1 ? 0 : side)) % 2);
          tone(y, i * dt, dt, f, 0.72, 0.006);
        }
        return y;
      }
      a = lane(0);
      b = lane(1);
      break;
    }
    case 'huggins': {
      a = blank(4.096);
      b = blank(4.096);
      if (m === 2) {
        tone(a, 0, 4.096, p, 0.55);
        b = a;
      } else {
        const [l, r] = phaseNoise(p, m === 1);
        for (const at of [0, l.length]) {
          a.set(l, at);
          b.set(r, at);
        }
      }
      break;
    }
    case 'beats': {
      a = blank(4);
      b = blank(4);
      for (const [i, y] of [a, b].entries()) {
        tone(y, 0, 4, 320 + (i - 0.5) * p, m === 1 ? 0.5 : 0.7);
        if (m === 1) tone(y, 0, 4, 320 + (0.5 - i) * p, 0.5);
      }
      break;
    }
    case 'bmld': {
      a = material(() => rng() - 0.5, 3.6, 0.44);
      b = a.slice();
      if (m !== 2)
        for (const t of burstTimes) {
          const amp = 0.44 * Math.SQRT2 * gain(p);
          tone(a, t, 0.38, 500, amp, 0.025);
          tone(b, t, 0.38, 500, m === 0 ? -amp : amp, 0.025);
        }
      break;
    }
    case 'mcgurk': {
      a = m === 3 ? blank(4.8) : level(input!.clip, 0.36);
      break;
    }
    case 'vent':
    case 'bounce': {
      a = blank(3.2);
      const times = id === 'vent' ? knockTimes : m === 0 ? [crossing + p / 1000] : [];
      for (const t of times) add(a, t - 0.018, 0.036, () => 1.75 * (rng() - 0.5), 0.009);
      break;
    }
    case 'restoration':
    case 'song':
    case 'verbal':
    case 'sine':
    case 'phantom': {
      [a, b] = words(id, p, m, input!);
      break;
    }
    case 'precedence': {
      a = blank(3.1);
      b = blank(3.1);
      const click = material(() => rng() - 0.5, 0.008, 0.64);
      for (let i = 0; i < 5; i++) {
        const t = 0.24 + i * 0.58;
        place(a, t, click);
        place(b, t + echoLag(p, m), click);
      }
      break;
    }
    case 'pan': {
      const x = material(band(51), 3, 0.58),
        y = m === 1 ? material(band(12), 3, 0.58) : x;
      const theta = Math.atan(gain(p));
      a = x.map((v) => v * Math.cos(theta));
      b = y.map((v) => v * Math.sin(theta));
      break;
    }
    case 'salt': {
      const dt = stepTime(p, m),
        cycle = 6 * dt + 0.7;
      a = blank(cycle * 3);
      b = blank(cycle * 3);
      const hit = material(() => rng() - 0.5, 0.006, 0.92);
      for (let k = 0; k < 3; k++)
        for (let i = 0; i < 6; i++) {
          const t = 0.2 + k * cycle + i * dt,
            theta = Math.atan(gain(9 * (m === 1 ? (2 * i) / 5 - 1 : i >= 3 ? 1 : -1)));
          add(a, t, 0.006, (_, j) => hit[j] * Math.cos(theta), 0.001);
          add(b, t, 0.006, (_, j) => hit[j] * Math.sin(theta), 0.001);
        }
      break;
    }
    case 'motion': {
      a = blank(p + 0.95);
      b = blank(p + 0.95);
      // Mirror the same adaptor exactly. Generate the probe separately so
      // its noise samples and level cannot depend on the number of sweeps.
      if (p) {
        const x = material(band(1, 1000, 0.975), p, 0.56);
        for (let i = 0; i < x.length; i++) {
          const u = (i % fs) / fs,
            theta = 0.12 + (Math.PI / 2 - 0.24) * (u / 0.97),
            amp = x[i] * gate(u, 0.97, 0.035);
          a[i] = amp * Math.cos(theta);
          b[i] = amp * Math.sin(theta);
        }
        if (m === 1) [a, b] = [b, a];
      }
      const probe = material(band(2, 1000, 0.975), 0.68, 0.56 / Math.SQRT2);
      add(a, p + 0.14, 0.68, (_, i) => probe[i], 0.02);
      b.set(a.subarray(frames(p)), frames(p));
      break;
    }
    default:
      throw Error('Unknown exhibit ' + id);
  }
  // Shared ceiling preserves ILD and interaural polarity. No per-channel AGC.
  const pair: Pair = [a, b ?? a];
  let peak = 0;
  for (const c of pair) for (const x of c) peak = Math.max(peak, Math.abs(x));
  const scale = Math.min(0.22, 0.76 / Math.max(0.001, peak));
  for (const c of new Set(pair))
    for (let j = 0; j < c.length; j++) c[j] *= scale * gate(j / fs, (c.length - 1) / fs, 0.012);
  return pair;
}
export function route([l, r]: Pair, routing: Routing): Pair {
  if (routing === 'swap') return [r, l];
  if (routing === 'left') return [l, new Float32Array(l.length)];
  if (routing === 'right') return [new Float32Array(r.length), r];
  return [l, r];
}
export function check(side: 'left' | 'right') {
  const y = blank(1.2);
  for (const t of [0.1, 0.6]) tone(y, t, 0.36, 440, 0.12, 0.04);
  return route([y, y], side);
}
