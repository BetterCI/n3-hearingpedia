import { fs, signal, clamp, random, level, rms, tau, sine } from './core.ts';

export function fft(re: Float64Array, im: Float64Array, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len *= 2)
    for (let k = 0; k < len / 2; k++) {
      const a = ((inverse ? 1 : -1) * tau * k) / len,
        c = Math.cos(a),
        s = Math.sin(a);
      for (let i = k; i < n; i += len) {
        const j = i + len / 2,
          x = c * re[j] - s * im[j],
          y = c * im[j] + s * re[j];
        re[j] = re[i] - x;
        im[j] = im[i] - y;
        re[i] += x;
        im[i] += y;
      }
    }
  if (inverse)
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
}

export function frame(x: Float32Array, offset: number, n = 512, pre = 0) {
  const re = new Float64Array(n),
    im = new Float64Array(n);
  for (let j = 0; j < n; j++)
    re[j] = ((x[offset + j] || 0) - pre * (x[offset + j - 1] || 0)) * (0.5 - 0.5 * Math.cos((tau * j) / n));
  const samples = re.slice();
  fft(re, im);
  return { samples, mag: re.map((v, i) => Math.hypot(v, im[i])) };
}

// Sine analysis/synthesis windows with 50% overlap, including both boundary frames.
export function mask(
  x: Float32Array,
  reference: Float32Array | undefined,
  weight: (t: number, f: number, power: number, other: number) => number,
) {
  const n = 512,
    hop = n / 2;
  const win = Float64Array.from({ length: n }, (_, j) => Math.sin((Math.PI * (j + 0.5)) / n));
  const y = new Float32Array(x.length);
  const re = new Float64Array(n),
    im = re.slice(),
    rr = re.slice(),
    ri = re.slice();
  const image = Array.from({ length: 64 }, () => new Float32Array(96));
  for (let off = -hop; off < x.length; off += hop) {
    for (let j = 0; j < n; j++) {
      re[j] = (x[off + j] || 0) * win[j];
      im[j] = 0;
      if (reference) {
        rr[j] = (reference[off + j] || 0) * win[j];
        ri[j] = 0;
      }
    }
    fft(re, im);
    if (reference) fft(rr, ri);
    const t = clamp((off + hop) / x.length, 0, 0.999999);
    for (let k = 0; k <= hop; k++) {
      const p = re[k] ** 2 + im[k] ** 2,
        r = rr[k] ** 2 + ri[k] ** 2;
      const w = weight(t, k / hop, p, r);
      re[k] *= w;
      im[k] *= w;
      if (k > 0 && k < hop) {
        re[n - k] = re[k];
        im[n - k] = -im[k];
      }
      const row = image[Math.min(63, Math.floor(k / 4))],
        col = Math.floor(t * 96);
      row[col] = Math.max(row[col], Math.log1p(12 * p * w * w));
    }
    fft(re, im, true);
    for (let i = Math.max(0, off); i < Math.min(off + n, x.length); i++) y[i] += re[i - off] * win[i - off];
  }
  return { y, image };
}

export function lowpass(x: Float32Array, hz: number) {
  const a = 1 - Math.exp((-tau * hz) / fs);
  let s = 0;
  return x.map((v) => (s += a * (v - s)));
}
export function band(x: Float32Array, lo: number, hi: number) {
  // Two cascaded constant-peak second-order bandpass sections.
  const fc = Math.sqrt(hi * lo),
    w = (tau * fc) / fs;
  const alpha = (Math.sin(w) * (hi - lo)) / (2 * fc),
    b = alpha / (1 + alpha);
  const a1 = (-2 * Math.cos(w)) / (1 + alpha),
    a2 = (1 - alpha) / (1 + alpha);
  function section(input: Float32Array) {
    let u = 0,
      v = 0;
    return input.map((s, i) => {
      const z = b * (s - (input[i - 2] || 0)) - a1 * u - a2 * v;
      v = u;
      u = z;
      return z;
    });
  }
  return section(section(x));
}
export function envelope(x: Float32Array, hz: number) {
  return lowpass(lowpass(x.map(Math.abs), hz), hz);
}
export function bank(x: Float32Array, m: number, hz: number, lo = 200, hi = 6000) {
  return Array.from({ length: m }, (_, i) => {
    const l = lo * (hi / lo) ** (i / m),
      h = lo * (hi / lo) ** ((i + 1) / m);
    const audio = band(x, l, h);
    return { l, h, audio, env: envelope(audio, hz) };
  });
}
export function vocode(
  x: Float32Array,
  m: number,
  hz: number,
  carrier: number,
  lo: number,
  hi: number,
  shift: number,
  carrierSeed = 7,
) {
  const rng = random(carrierSeed),
    y = new Float32Array(x.length),
    envelopes: Float32Array[] = [];
  for (const { env, l, h } of bank(x, m, hz, lo, hi)) {
    envelopes.push(env);
    const factor = 2 ** (shift / 12);
    const raw =
      carrier === 0
        ? signal(x.length, (i) => sine(factor * Math.sqrt(l * h), i / fs))
        : band(
            signal(x.length, () => rng() - 0.5),
            l * factor,
            h * factor,
          );
    const scale = 1 / Math.max(1e-8, rms(raw));
    for (let j = 0; j < x.length; j++) y[j] += raw[j] * env[j] * scale;
  }
  return { y: level(y, rms(x)), envelopes };
}
