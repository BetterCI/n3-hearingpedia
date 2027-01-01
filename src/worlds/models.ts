import { band, bank, fft, mask, envelope } from '../lib/studio/dsp.ts';
import { fs, gain, range, rms, random, signal, gate, level, db, sine } from '../lib/studio/core.ts';
import { processAudio, program } from '../lib/hearing-aid.ts';
import { ages, ageHz } from './ages.ts';
import { mix, stems, type Inputs } from './scene.ts';
import { species, carriers, testSpanOnly } from './catalog.ts';
import { clip, hz, forSlot, type Plan } from './settings.ts';

export function distribution(p: Plan) {
  return p.age < 20 ? undefined : ages[p.sex][Math.floor(p.age / 10) - 2];
}
export function atFrequency(f: number, axis: number[], v: number[]) {
  const j = axis.findIndex((x) => x >= f);
  if (j < 0) return v[v.length - 1];
  if (!j) return v[0];
  return v[j - 1] + ((v[j] - v[j - 1]) * Math.log(f / axis[j - 1])) / Math.log(axis[j] / axis[j - 1]);
}
// Sine-windowed WOLA. Blur power, preserve phase. No SPL calibration or
// assumed mapping from an audiogram to supra-threshold deficits.
export function impair(x: Float32Array, p: Plan, ear: number, age = false) {
  const data = age ? distribution(p)?.[p.quantile] : ear ? p.right : p.left;
  if (!data || (!age && !p.smear && !p.blur && (!p.atten || data.every((v) => v <= 0)))) return x;
  const n = 512,
    h = n / 2,
    out = new Float32Array(x.length);
  const re = new Float64Array(n),
    im = re.slice(),
    energy = re.slice(),
    integral = re.slice(),
    trace = re.slice();
  const win = Float64Array.from({ length: n }, (_, j) => Math.sin((Math.PI * (j + 0.5)) / n));
  const loss = range(h + 1, (k) =>
    Math.max(0, atFrequency((k * fs) / n, age ? ageHz : hz, data)),
  );
  const smooth = age || !p.blur ? 0 : Math.exp((-1000 * h) / fs / p.blur);
  for (let off = -h; off < x.length; off += h) {
    for (let j = 0; j < n; j++) {
      re[j] = (x[off + j] || 0) * win[j];
      im[j] = 0;
    }
    fft(re, im);
    for (let k = 0; k <= h; k++) {
      energy[k] = re[k] ** 2 + im[k] ** 2;
      integral[k + 1] = integral[k] + energy[k];
    }
    for (let k = 0; k <= h; k++) {
      const radius = age ? 0 : Math.round(p.smear * (1 + k / 48)),
        a = Math.max(0, k - radius),
        b = Math.min(h, k + radius) + 1;
      const target = (integral[b] - integral[a]) / (b - a);
      trace[k] = smooth * trace[k] + (1 - smooth) * target;
      const mag = Math.sqrt(trace[k]),
        input = db((2 * mag) / n);
      const expansion = age || !p.recruit ? 0 : clip((input + 56) / 42, 0, 1);
      const reduction = (age || p.atten ? loss[k] * 0.58 : 0) * (1 - 0.78 * expansion);
      const ratio = (mag / Math.max(1e-12, Math.sqrt(energy[k]))) * gain(-reduction);
      re[k] *= ratio;
      im[k] *= ratio;
      if (k > 0 && k < h) {
        re[n - k] = re[k];
        im[n - k] = -im[k];
      }
    }
    fft(re, im, true);
    for (let j = Math.max(0, -off); j < Math.min(n, x.length - off); j++) out[j + off] += re[j] * win[j];
  }
  return out;
}
export function implant(x: Float32Array, p: Plan, kind: string, ear = 0) {
  const m = p.channels,
    N = Math.min(p.peaks, m - Number(p.dead > 0 && p.dead <= m)),
    hop = 32,
    frames = Math.ceil(x.length / hop);
  const filters = bank(x, m, p.cut, p.base, 6300),
    rng = random(913 + ear);
  const y = new Float32Array(x.length);
  const envelopes = Array.from({ length: m }, () => new Float32Array(frames)),
    events = envelopes.map((a) => a.slice());
  const times = envelopes.map(() => new Int32Array(frames).fill(-1));
  for (let k = 0; k < frames; k++) {
    // Average over the selection interval instead of sampling its first point.
    const start = k * hop, end = Math.min(start + hop, x.length);
    const e = filters.map(({ env }, j) => {
      let sum = 0;
      for (let i = start; i < end; i++) sum += env[i];
      return (envelopes[j][k] = sum / (end - start));
    });
    const order = range(m, (j) => j)
      .filter((j) => j + 1 !== p.dead)
      .sort((a, b) => e[b] - e[a])
      .slice(0, N);
    order
      .sort((a, b) => a - b)
      .forEach((j, r) => {
        events[j][k] = e[j];
        times[j][k] = k * hop + Math.floor(((r + 0.5) * hop) / N);
      });
  }
  filters.forEach(({ l, h, env }, j) => {
    const scale = 2 ** (p.shift / 12),
      fc = Math.sqrt(l * h) * scale;
    const carrier =
      kind === 'noise' || kind === 'gen'
        ? level(
            band(
              signal(x.length, () => rng() - 0.5),
              l * scale,
              h * scale,
            ),
          )
        : signal(x.length, (i) => Math.SQRT2 * sine(fc, i / fs));
    // Keep noise seeds aligned across conditions, but never synthesize an off channel.
    if (j + 1 === p.dead) return;
    const field = new Float32Array(x.length);
    for (let k = 0; k < frames; k++) {
      const e = events[j][k],
        t = times[j][k];
      const event = (amplitude: number, at: number) => {
        if (amplitude <= 0 || at < 0) return;
        if (kind === 'sine' || kind === 'noise') {
          for (let i = k * hop; i < Math.min((k + 1) * hop, x.length); i++)
            field[i] += amplitude * (e && at === t ? env[i] / e : 1);
        } else {
          const D = kind === 'pulse' ? 8 : (fs * p.width) / fc,
            span = Math.ceil(D * 1.6);
          for (let i = Math.max(0, at - span); i < Math.min(x.length, at + span); i++) {
            const u = (i - at) / D;
            field[i] +=
              amplitude * (kind === 'pulse' ? (Math.abs(u) < 0.5 ? 1 : 0) : Math.exp(-Math.PI * u * u));
          }
        }
      };
      event(e, t);
      if (p.spread)
        for (const b of [j - 1, j + 1]) if (events[b]) event(p.spread * events[b][k], times[b][k]);
    }
    for (let i = 0; i < x.length; i++) y[i] += carrier[i] * field[i];
  });
  // Fixed carrier scale. Optional energy matching is applied jointly across ears later.
  return {
    y,
    envelopes,
    events,
    times,
    centres: filters.map((f) => Math.sqrt(f.l * f.h) * 2 ** (p.shift / 12)),
  };
}
export const phenomena = [
  ['蝙蝠超声', 'Bat ultrasound', 48000, 0.035],
  ['昆虫高频', 'High insect calls', 24000, 0.07],
  ['须鲸低频', 'Baleen whale call', 20, 6],
  ['地震振动', 'Seismic vibration', 4, 24],
  ['火山震颤', 'Volcanic tremor', 2, 45],
  ['海洋低频', 'Ocean swell', 0.2, 60],
  ['结构振动', 'Structural vibration', 12, 8],
  ['电磁振荡', 'EM oscillation', 30000, 0.12],
] as const;
export function mapping(p: Plan, model: string) {
  const id =
    (
      {
        bat: 0,
        dolphin: 0,
        beluga: 0,
        mouse: 0,
        cat: 1,
        dog: 1,
        cricket: 1,
        elephant: 2,
        custom: 0,
      } as Record<string, number>
    )[model] ?? p.phenomenon;
  const source =
    (
      {
        dolphin: 96000,
        beluga: 75000,
        elephant: 16,
        mouse: 65000,
        cat: 42000,
        dog: 28000,
        custom: 32000,
      } as Record<string, number>
    )[model] ?? phenomena[id][2];
  const speed =
    ((source > 1000 ? (model === 'cat' ? 2950 : model === 'dog' ? 1770 : 2200) : 260) / source) * 2 ** p.rate;
  const frequency = source * speed + p.offset;
  const echo = ['bat', 'dolphin', 'beluga'].includes(model);
  const delay = (2 * p.echo) / (model === 'bat' ? 343 : 1500);
  return { source, speed, frequency, delay, echo, interval: phenomena[id][3] / speed, id };
}
export function translated(n: number, p: Plan, model: string) {
  const { frequency: f, interval, echo, delay, speed, id } = mapping(p, model);
  const period = Math.max(echo ? delay / speed + 0.23 : 0.09, interval);
  const duration = echo ? 0.0012 / speed : Math.min(period * 0.67, 0.84);
  const y = signal(n, (i) => {
    const t = (i / fs) % period;
    const burst = (u: number) =>
      u < 0 || u > duration
        ? 0
        : gate(u, duration, Math.min(0.012, duration / 3)) *
          Math.exp((-1.7 * u) / duration) *
          (sine(f, u) + 0.2 * sine(f * (id === 7 ? 1.13 : 1.22), u));
    return burst(t) + (echo ? 0.48 * burst(t - delay / speed) : 0);
  });
  return level(y, 0.036);
}
function custom(x: Float32Array, p: Plan) {
  const y = new Float32Array(x.length);
  const filters = bank(x, p.bands, p.temporal, p.low, Math.min(7300, p.high));
  for (const { audio, env } of filters) {
    const ref = envelope(audio, 300);
    for (let j = 0; j < y.length; j++) {
      const a = env[j],
        r = ref[j];
      const ratio = Math.min(6, a / (r + 0.0001));
      y[j] +=
        audio[j] *
        ratio *
        gain(clip((-30 - db(a)) * (1 - 1 / p.ratio), -20, 20)) *
        Math.min(1, a / gain(-p.dyn));
    }
  }
  return y;
}
export type Trace = Omit<ReturnType<typeof implant>, 'y'>;
export type Result = {
  ears: Float32Array[];
  snr: number | null;
  trace?: Trace;
  input: Float32Array;
  energy: number;
  peak: number;
  scale: number;
  model: string;
};
export function render(stem: Float32Array[], p: Plan, model: string): Result {
  const mixdown = mix(stem, p, model),
    animal = species.find((s) => s[0] === model);
  let trace: Trace | undefined;
  const ears = mixdown.ears.map((x, ear) => {
    function run(): Float32Array {
      if (carriers.includes(model) || model === 'bilateral' || model === 'bimodal') {
        if (model === 'bimodal' && ear) return processAudio(x, program()).output;
        const { y, ...data } = implant(x, p, carriers.includes(model) ? model : 'noise', ear);
        if (!ear) trace = data;
        return y;
      }
      if (model === 'age' || model === 'loss') return impair(x, p, ear, model === 'age');
      if (model === 'linear') return x.map((v) => v * gain(9));
      if (model === 'lower' || model === 'wdrc')
        return processAudio(x, program(model === 'lower' ? 4 : 0)).output;
      if (model === 'bone') return mask(x, undefined, (_, f) => (f < 0.56 ? 1 : 0.25)).y;
      if (model === 'sonify') {
        const factor = Math.min(1, rms(x) / 0.035);
        return translated(x.length, p, model).map((v) => v * factor);
      }
      if (model === 'custom' || animal) {
        const lo = animal?.[2] ?? p.low,
          hi = animal?.[3] ?? p.high;
        const y =
          model === 'custom'
            ? custom(x, p)
            : testSpanOnly(model)
              ? x.slice()
              : mask(x, undefined, (_, f) => (f * fs / 2 >= lo && f * fs / 2 <= hi ? 1 : 0.04)).y;
        if (model !== 'human' && (hi >= 24000 || lo < 20) && (model !== 'custom' || hi >= 32000)) {
          const cue = translated(x.length, p, model),
            r = rms(x) / 0.035;
          for (let j = 0; j < y.length; j++) y[j] += cue[j] * Math.min(1, r);
        }
        return y;
      }
      return x;
    }
    const y = run();
    return y.map((v, i) =>
      ear && (model === 'mono' || p.one)
        ? 0
        : Number.isFinite(v)
          ? v * gate(i / fs, (y.length - 1) / fs, 0.022)
          : 0,
    );
  });
  const energy = Math.hypot(rms(ears[0]), rms(ears[1])) / Math.SQRT2;
  let peak = 0;
  for (const x of ears) for (const v of x) peak = Math.max(peak, Math.abs(v));
  return { model, ears, trace, input: mixdown.ears[0], energy, peak, snr: model === 'sonify' ? null : mixdown.snr, scale: 1 };
}
export function compare(p: Plan, media: Inputs) {
  const sources = stems(p, media);
  const results = p.slots.map((model, i) => render(sources, forSlot(p, i), model));
  const target = Math.max(...results.map((r) => r.energy));
  for (const r of results) if (p.match && r.energy > 1e-7) r.scale = target / r.energy;
  const headroom = 0.28 / Math.max(0.28, ...results.map((r) => r.peak * r.scale));
  for (const r of results) r.scale *= headroom;
  return results;
}
