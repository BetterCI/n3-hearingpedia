import { fs, random, gate, signal, level, sine, gain, rms } from '../lib/studio/core.ts';
import { band, lowpass } from '../lib/studio/dsp.ts';
import { getScene } from './catalog.ts';
import { clip, type Plan } from './settings.ts';

export const length = fs * 6;
export const speechIDs = ['sine', 'song', 'restoration'];
export type Inputs = { voices: Float32Array[]; local?: Float32Array };
export function nature(id: string, seed = 71) {
  const rng = random(seed),
    noise = signal(length, () => 2 * rng() - 1);
  const y = new Float32Array(length);
  function event(at: number, d: number, f: (t: number, u: number, i: number) => number) {
    const start = Math.round(at * fs),
      end = Math.min(length, start + Math.floor(d * fs));
    for (let i = start; i < end; i++) {
      const t = (i - start) / fs;
      y[i] += gate(t, d, Math.min(0.008, d * 0.2)) * f(t, t / d, i);
    }
  }
  const bed = (lo: number, hi: number, speed: number, depth: number) => {
    const x = level(band(noise, lo, hi), 0.18);
    event(0, 6, (t, _, i) => x[i] * (1 + depth * sine(speed, t) + 0.14 * sine(0.67, t)));
  };
  if (id === 'bird') {
    for (const at of [0.18, 1.54, 3.28, 4.94]) {
      const pitch = 1800 + rng() * 650;
      for (let j = 0; j < 5; j++) {
        const f = pitch * (1 + [0, 0.25, 0.37, 0.08, 0.12][j]),
          d = 0.09 + 0.12 * rng();
        event(
          at + j * 0.171,
          d,
          (t, u) =>
            Math.sin(Math.PI * u) ** 0.6 *
            (sine(f * (1 + 0.19 * u - 0.23 * u * u), t) + 0.25 * sine(2 * f, t)),
        );
      }
    }
  } else if (id === 'bugs') {
    for (let j = 0; j < 12; j++)
      for (let k = 0; k < 5; k++)
        event(0.04 + 0.48 * j + 0.041 * k, 0.023, (t) => sine(4520, t) + 0.3 * sine(4850, t));
  } else if (id === 'frog') {
    for (const at of [0.1, 0.46, 1.9, 2.26, 3.7, 4.8, 5.16])
      event(
        at,
        0.29,
        (t, u) =>
          Math.sin(Math.PI * u) * (1 + 0.68 * sine(32, t)) * (sine(340 - 75 * u, t) + 0.6 * sine(860, t)),
      );
  } else if (id === 'whale') {
    for (const at of [0.06, 3.1])
      event(
        at,
        2.73,
        (t, u) =>
          Math.sin(Math.PI * u) * (sine(145 + 74 * Math.sin(3 * u), t) + 0.24 * sine(330 - 25 * u, t)),
      );
  } else if (id === 'click') {
    for (let j = 0; j < 65; j++)
      event(0.25 + j * 0.117 - 0.00063 * j * j, 0.004, (t) => sine(3450, t) * Math.exp(-530 * t));
  } else if (['water', 'pond', 'rain', 'surf'].includes(id)) {
    bed(id === 'surf' ? 70 : 280, id === 'rain' ? 5700 : 1800, 0.32, id === 'surf' ? 0.79 : 0.24);
    for (let j = 0; j < (id === 'rain' ? 1200 : id === 'water' ? 430 : 80); j++) {
      const f = 500 + 3000 * rng(),
        v = rng() * 0.55;
      event(
        5.98 * rng(),
        0.027,
        (t, u, i) => v * Math.exp(-4 * u) * (id === 'rain' ? noise[i] : sine(f * (1 + 0.23 * u), t)),
      );
    }
  } else if (['bus', 'motor', 'car', 'rail'].includes(id)) {
    bed(65, 540, 0.41, 0.4);
    const f = id === 'bus' ? 65 : id === 'motor' ? 128 : id === 'car' ? 94 : 175;
    event(
      0,
      6,
      (t, u) =>
        (0.3 + 0.7 * Math.sin(Math.PI * u)) *
        (sine(f * (1.2 - 0.17 * u), t) +
          0.3 * sine(3 * f * (1.2 - 0.17 * u), t) +
          0.29 * noise[Math.floor(t * fs)]),
    );
    if (id === 'rail')
      for (let j = 0; j < 14; j++) event(0.38 * j, 0.09, (_, u, i) => noise[i] * Math.exp(-5 * u));
  } else if (['plate', 'bell', 'chime', 'horn'].includes(id)) {
    const f = id === 'bell' ? 412 : id === 'chime' ? 880 : id === 'horn' ? 344 : 1600;
    for (const at of [0.23, 2.18, 4.3]) {
      const base = f * (id === 'plate' ? 1 + 0.6 * rng() : 1);
      event(
        at,
        id === 'horn' ? 0.46 : 1.6,
        (t, u) =>
          Math.exp(-u * (id === 'horn' ? 1 : id === 'plate' ? 16 : 4)) *
          (sine(base, t) +
            0.51 * sine(base * (id === 'horn' ? 1.25 : 1.51), t) +
            0.26 * sine(2.65 * base, t)),
      );
    }
  } else {
    const x = band(noise, id === 'step' ? 55 : 650, id === 'step' ? 650 : 5230);
    const per = id === 'step' ? 0.55 : id === 'keys' ? 0.19 : id === 'leaves' ? 0.38 : 1.2;
    for (let j = 0; j < 5.7 / per; j++) {
      const v = 0.3 + rng(),
        d = id === 'keys' ? 0.05 : id === 'step' ? 0.14 : 0.15 + rng() * 0.32;
      event(
        0.09 + j * per + rng() * 0.09,
        d,
        (t, u, i) => x[i] * v * Math.sin(Math.PI * u) * (1 + 0.52 * sine(28, t)),
      );
    }
  }
  return level(y, 0.07);
}
// A faster readout shifts high frequencies above Nyquist. Filter the speech
// first, keeping the original samples for normal or slower playback.
function beforeSpeedup(x: Float32Array, rate: number) {
  if (rate <= 1) return x;
  const half = 32, edge = 0.46 / rate;
  const taps = Array.from({ length: 2 * half + 1 }, (_, j) => {
    const k = j - half;
    const sinc = k ? Math.sin(2 * Math.PI * edge * k) / (Math.PI * k) : 2 * edge;
    return sinc * (0.5 + 0.5 * Math.cos(Math.PI * k / half));
  });
  const sum = taps.reduce((a, b) => a + b);
  return x.map((_, i) => {
    let v = 0;
    for (let j = 0; j < taps.length; j++) v += taps[j] * (x[i + j - half] || 0);
    return v / sum;
  });
}
export function stems(p: Plan, media: Inputs) {
  if (media.local) return [media.local];
  const s = getScene(p.scene);
  return s.tracks.map((id, i) => {
    if (!s.speech || i > 2) return nature(id, 42 + i);
    const rate = p.speed * (i === p.target ? 1 : p.voices === 1 ? 0.85 : p.voices === 2 ? 1.14 : 1);
    const x = beforeSpeedup(media.voices[(p.take + i) % 3], rate);
    const off = Math.round(fs * (i === p.target ? 0.32 : 0.1 + 0.18 * i));
    // Preserve at least one complete sentence (including late keywords) at slow rates.
    const period = Math.max(Math.round(length * 0.52), Math.ceil(x.length / rate) + Math.round(0.12 * fs));
    const y = signal(length, (j) => {
      if (j < off) return 0;
      const v = ((j - off) % period) * rate;
      const k = Math.floor(v);
      return (
        ((x[k] || 0) * (1 - (v - k)) + (x[k + 1] || 0) * (v - k)) *
        gate(v / fs, x.length / fs, 0.015)
      );
    });
    return level(y, 0.07);
  });
}
export function path(p: Plan, i: number, model: string) {
  const t = p.tracks[i],
    water = p.scene === 'ocean',
    c = water ? 1500 : 343;
  const rad = Math.PI / 180,
    az = t.az * rad,
    el = t.el * rad;
  const dx = t.dist * Math.sin(az) * Math.cos(el) - p.x,
    dz = t.dist * Math.cos(az) * Math.cos(el) - p.z,
    dy = t.dist * Math.sin(el);
  const dist = Math.max(0.4, Math.hypot(dx, dz, dy)),
    angle = Math.atan2(dx, dz) - (p.lock ? 0 : p.head) * rad;
  const lateral = (Math.sin(angle) * Math.hypot(dx, dz)) / dist;
  const spacing = model === 'custom' ? p.spacing : 0.18;
  const shade = model === 'custom' ? p.pinna : 0.65;
  const itd = (spacing * lateral) / c,
    ild = shade * 16 * lateral;
  return {
    itd,
    ild,
    dist,
    delay: dist / c,
    angle: Math.atan2(Math.sin(angle), Math.cos(angle)) / rad,
    first: (dist + 0.74 * p.room) / c,
    shade,
    dy,
    lateral,
  };
}
// Fractional delays and a two-band head shadow. Positive ITD = left later.
export function direct(x: Float32Array, p: Plan, i: number, model: string, ear: number) {
  const { itd, ild, delay, dist, angle, dy, shade } = path(p, i, model);
  const sign = ear === 0 ? 1 : -1,
    t = p.tracks[i],
    extra = Math.max(0, sign * itd),
    far = gain(-Math.max(0, sign * ild));
  const a = lowpass(x, 1150),
    b = lowpass(x, 3500);
  const dir = 0.5 + 0.5 * Math.cos((angle * Math.PI) / 180);
  const weight = ((model === 'focus' ? 0.1 + 0.9 * dir : 1) * (t.block ? 0.26 : 1)) / Math.max(0.85, dist);
  const high = t.block ? 0.09 : 1 - shade * (0.38 * (1 - dir) + 0.26 * (1 - dy / dist));
  const lag = (delay + extra) * fs,
    k = Math.floor(lag),
    frac = lag - k;
  const out = new Float32Array(x.length);
  let prev = 0;
  for (let j = 0; j + k < x.length; j++) {
    const v =
      weight *
      (a[j] * gain(-0.13 * Math.max(0, sign * ild)) +
        far * ((b[j] - a[j]) * (t.block ? 0.13 : 1) + (x[j] - b[j]) * high));
    out[j + k] = v * (1 - frac) + prev * frac;
    prev = v;
  }
  return out;
}
export function room(x: Float32Array, p: Plan, ear: number) {
  if (!p.decay || p.wall >= 1) return x;
  const c = p.scene === 'ocean' ? 1500 : 343,
    scale = (p.room * fs) / c;
  const y = x.slice(),
    wet = Math.sqrt(1 - p.wall);
  for (const [i, d] of [0.74, 1.21, 1.67].entries()) {
    const lag = Math.round(scale * (d + ear * i * 0.019));
    for (let j = lag; j < x.length; j++) y[j] += (0.28 * wet * x[j - lag]) / (i + 1);
  }
  for (const m of [1.41, 1.73, 2.12, 2.59]) {
    const lag = Math.max(41, Math.round(scale * (m + ear * 0.037))),
      feedback = 0.001 ** (lag / (fs * p.decay)),
      buf = new Float32Array(lag);
    for (let j = 0; j < x.length; j++) {
      const k = j % lag;
      y[j] += 0.22 * wet * buf[k];
      buf[k] = x[j] + feedback * buf[k];
    }
  }
  return y;
}
export function mix(stems: Float32Array[], p: Plan, model: string) {
  const s = getScene(p.scene),
    target = stems.length === 1 ? 0 : p.target;
  const others = [0, 1, 2].filter((i) => i !== target).slice(0, p.talkers);
  const weights = stems.map((_, i) => {
    const t = p.tracks[i];
    if (t.mute || (p.solo >= 0 && p.solo !== i)) return 0;
    if (s.speech && target < 3 && i !== target && i < 3 && !others.includes(i) && p.solo < 0) return 0;
    return t.vol / 100;
  });
  const competing = signal(stems[0].length, () => 0);
  stems.forEach((x, i) => {
    if (i !== target) for (let j = 0; j < x.length; j++) competing[j] += x[j] * weights[i];
  });
  const r = rms(competing),
    ref = rms(stems[target]) * weights[target];
  const snrGain = s.speech && ref > 0 && r > 0 && p.solo < 0 ? clip((ref * gain(-p.snr)) / r, 0.03, 8) : 1;
  const ears = Array.from({ length: 2 }, (_, ear) => {
    const sum = new Float32Array(stems[0].length);
    stems.forEach((x, i) => {
      if (!weights[i]) return;
      const w =
        weights[i] *
        (i === target
          ? 1
          : snrGain *
            (model === 'extract' ? 0.06 : model === 'remote' ? 0.13 : model === 'denoise' ? 0.36 : 1));
      const v = direct(x, p, i, model, ear);
      for (let j = 0; j < sum.length; j++) sum[j] += w * v[j];
    });
    const y = room(sum, p, ear);
    if (model === 'remote')
      for (let j = 0; j < sum.length; j++) y[j] = 0.25 * y[j] + 0.75 * weights[target] * stems[target][j];
    return y;
  });
  return { ears, snr: ref && r ? 20 * Math.log10(ref / (r * snrGain)) : null };
}
