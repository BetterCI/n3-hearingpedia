/* n³ SoundGram | signal processing shared by the browser and the numerical tests. */
'use strict';
const DSP = (() => {
  const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
  const db = power => 10 * Math.log10(Math.max(1e-15, power));
  const TAU = 2 * Math.PI;

  // A clip and the microphone ring buffer use the same sample clock.
  function sample(source, index, channel = 0) {
    const n = source.l.length;
    if (source.live) {
      if (index < Math.max(0, source.end - n) || index >= source.end) return 0;
      index %= n;
    } else if (index < 0 || index >= n) {
      if (!source.wrap || (index < 0 && source.kind === 'file')) return 0;
      index = ((index % n) + n) % n;
    }
    if (channel === 1) return source.l[index];
    if (channel === 2) return source.r[index];
    return (source.l[index] + source.r[index]) * 0.5;
  }

  class FFT {
    constructor(size, windowName = 'Hann') {
      this.n = size;
      this.re = new Float64Array(size);
      this.im = new Float64Array(size);
      this.rev = new Uint16Array(size);
      this.sin = new Float64Array(size / 2);
      this.cos = new Float64Array(size / 2);
      this.window = new Float64Array(size);
      let sum = 0;
      for (let i = 0; i < size; i++) {
        const angle = TAU * i / size;
        this.rev[i] = (this.rev[i >> 1] >> 1) | ((i & 1) * size / 2);
        if (i < size / 2) {
          this.sin[i] = -Math.sin(angle);
          this.cos[i] = Math.cos(angle);
        }
        this.window[i] = windowName === 'Blackman' ?
          0.42 - 0.5 * Math.cos(angle) + 0.08 * Math.cos(2 * angle) :
          windowName === 'Hamming' ? 0.54 - 0.46 * Math.cos(angle) : 0.5 - 0.5 * Math.cos(angle);
        sum += this.window[i];
      }
      this.norm = (2 / sum) ** 2;
      // Convert the sum of positive-frequency bin powers to mean-square
      // signal level, allowing for this window's equivalent noise bandwidth.
      this.powerFactor = sum * sum / (2 * size * this.window.reduce((s,v)=>s+v*v,0));
    }
    // A bin-centred sine with peak amplitude 1 gives 0 dBFS.
    power(input, out) {
      const { re, im, n, rev, sin, cos, norm } = this;
      im.fill(0);
      for (let i = 0; i < n; i++) re[rev[i]] = input[i] * this.window[i];
      for (let width = 2; width <= n; width *= 2) {
        const half = width >> 1, stride = n / width;
        for (let start = 0; start < n; start += width) {
          for (let i = start, k = 0; i < start + half; i++, k += stride) {
            const j = i + half;
            const x = re[j] * cos[k] - im[j] * sin[k];
            const y = re[j] * sin[k] + im[j] * cos[k];
            re[j] = re[i] - x;
            im[j] = im[i] - y;
            re[i] += x;
            im[i] += y;
          }
        }
      }
      for (let i = 0; i <= n / 2; i++) out[i] = (re[i] ** 2 + im[i] ** 2) * norm;
      out[0] *= 0.25;
      out[n / 2] *= 0.25;
      return out;
    }
  }

  class STFT {
    constructor(source, settings) {
      this.src = source;
      this.size = settings.fft;
      this.fft = new FFT(this.size, settings.window);
      this.hop = Math.min(512, this.size >> 2);
      this.dt = this.hop / source.rate;
      this.hz = source.rate / this.size;
      this.input = new Float32Array(this.size);
      this.frames = new Array(Math.ceil(12.2 / this.dt));
    }
    // A frame number denotes the right edge of a causal analysis window.
    get(k) {
      const i = ((k % this.frames.length) + this.frames.length) % this.frames.length;
      let f = this.frames[i];
      if (f && k === f.k) return f;
      if (!f) this.frames[i] = f = { power: new Float32Array(this.size / 2 + 1) };
      const start = k * this.hop - this.size;
      let energy = 0;
      for (let j = 0; j < this.size; j++) {
        const s = sample(this.src, start + j);
        this.input[j] = s;
        energy += s * s;
      }
      const p = this.fft.power(this.input, f.power);
      let peak = 1;
      for (let j = 2; j < p.length; j++) if (p[j] > p[peak]) peak = j;
      let frac = 0;
      if (peak < p.length - 1 && p[peak] > 1e-12) {
        const a = db(p[peak - 1]), b = db(p[peak]), c = db(p[peak + 1]);
        frac = clamp(0.5 * (a - c) / (a - 2 * b + c) || 0, -0.5, 0.5);
      }
      f.k = k;
      f.rms = db(energy / this.size);
      f.peak = p[peak] > 1e-12 ? (peak + frac) * this.hz : 0;
      f.heights = f.heat = f.flow = null;
      return f;
    }
  }

  // Log-like ERB spacing is also useful for spreading out low-frequency ridges.
  function frequency(x, scale, max) {
    if (scale === 'linear') return x * max;
    if (scale === 'log') return 40 * (max / 40) ** x;
    if (scale === 'mel') return 700 * ((1 + max / 700) ** x - 1);
    return 230 * ((1 + max / 230) ** x - 1);
  }
  function fraction(hz, scale, max) {
    if (scale === 'linear') return hz / max;
    if (scale === 'log') return Math.log(hz / 40) / Math.log(max / 40);
    const c = scale === 'mel' ? 700 : 230;
    return Math.log1p(hz / c) / Math.log1p(max / c);
  }
  function interpolate(power, bin) {
    const i = Math.floor(bin);
    return power[i] + ((power[i + 1] ?? power[i]) - power[i]) * (bin - i);
  }
  // Peak-preserving resampling for a display with fewer pixels than FFT bins.
  function spectrum(power, hz, scale, max, count) {
    const result = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const left = frequency(Math.max(0, i - 0.5) / (count - 1), scale, max) / hz;
      const right = frequency(Math.min(count - 1, i + 0.5) / (count - 1), scale, max) / hz;
      let value = interpolate(power, frequency(i / (count - 1), scale, max) / hz);
      for (let j = Math.ceil(left); j <= right; j++) value = Math.max(value, power[j]);
      result[i] = db(value);
    }
    return result;
  }
  function mel(power, hz, max, count) {
    const result = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const left = frequency(i / (count + 1), 'mel', max) / hz;
      const mid = frequency((i + 1) / (count + 1), 'mel', max) / hz;
      const right = frequency((i + 2) / (count + 1), 'mel', max) / hz;
      let sum = 0, weights = 0;
      for (let bin = Math.ceil(left); bin <= right && bin < power.length; bin++) {
        const w = bin < mid ? (bin - left) / (mid - left) : (right - bin) / (right - mid);
        sum += power[bin] * w;
        weights += w;
      }
      result[i] = db(weights > 0 ? sum / weights : interpolate(power, mid));
    }
    return result;
  }
  function chroma(power, hz) {
    const result = new Float32Array(12);
    // Map interpolated spectral peaks onto pitch classes, A4 = 440 Hz.
    for (let i = Math.max(1, Math.ceil(55 / hz)); i < Math.min(power.length - 1, 4200 / hz); i++) {
      if (power[i] <= power[i - 1] || power[i] < power[i + 1] || power[i] < 1e-10) continue;
      const left = db(power[i - 1]), right = db(power[i + 1]);
      const offset = clamp(0.5 * (left - right) / (left - 2 * db(power[i]) + right), -0.5, 0.5);
      const pitch = 69 + 12 * Math.log2((i + offset) * hz / 440);
      const note = Math.floor(pitch), frac = pitch - note;
      const amp = Math.sqrt(power[i]);
      result[note % 12] += (1 - frac) * amp;
      result[(note + 1) % 12] += frac * amp;
    }
    return result.map(a => db(a * a));
  }

  // Research ACE band grouping, from the lowest frequency (E22) to E1.
  const widths = [1,1,1,1,1,1,1,1,1,2,2,2,2,3,3,4,4,5,5,6,7,8];
  const bands = widths.map((width, i) => {
    const bin = 2 + widths.slice(0, i).reduce((a, b) => a + b, 0);
    return { bin, width, gain: width === 1 ? 0.98 : width === 2 ? 0.68 : 0.65,
      low: (bin - 0.5) * 125, high: (bin + width - 0.5) * 125 };
  });

  class ACE {
    constructor(source, maxima = 8, rate = 900) {
      this.src = source;
      this.maxima = maxima;
      this.rate = rate;
      this.fft = new FFT(128);
      this.x = new Float32Array(128);
      this.power = new Float32Array(65);
      this.amp = new Float32Array(22);
      this.order = Array.from(bands.keys());
      this.frames = new Array(3 * rate);
      this.samples = new Float32Array(16000 * 4);
      this.keys = new Float64Array(this.samples.length).fill(NaN);
      // Windowed sinc anti-aliasing filter. Audio is resampled to 16 kHz.
      this.filter = new Float64Array(49);
      const cutoff = Math.min(7600 / source.rate, 0.49);
      for (let j = -24; j <= 24; j++) {
        this.filter[j + 24] = (j ? Math.sin(TAU * cutoff * j) / (Math.PI * j) : 2 * cutoff)
          * (0.5 + 0.5 * Math.cos(Math.PI * j / 24));
      }
    }
    resample(n) {
      const size = this.samples.length;
      const slot = (n % size + size) % size;
      if (this.keys[slot] === n) return this.samples[slot];
      const last = Math.floor(n * this.src.rate / 16000);
      let value = 0;
      for (let j = 0; j < this.filter.length; j++) value += this.filter[j] * sample(this.src, last - j);
      this.keys[slot] = n;
      return this.samples[slot] = value;
    }
    get(k) {
      const slot = ((k % this.frames.length) + this.frames.length) % this.frames.length;
      let frame = this.frames[slot];
      if (frame && frame.k === k) return frame;
      if (!frame) this.frames[slot] = frame = { levels: new Float32Array(22) };
      const start = Math.floor(k * 16000 / this.rate) - 128;
      let prev = this.resample(start - 1);
      for (let j = 0; j < 128; j++) {
        const value = this.resample(start + j);
        this.x[j] = value - 0.95 * prev;
        prev = value;
      }
      const power = this.fft.power(this.x, this.power);
      for (let i = 0; i < 22; i++) {
        const { bin, width, gain } = bands[i];
        let sum = 0;
        for (let j = 0; j < width; j++) sum += power[bin + j];
        this.amp[i] = gain * Math.sqrt(sum);
      }
      this.order.sort((a,b) => this.amp[b] - this.amp[a] || a - b);
      frame.levels.fill(0);
      for (let i = 0; i < this.maxima; i++) {
        const band = this.order[i];
        // Illustrative logarithmic loudness growth, normalized, no device mapping.
        const x = clamp((this.amp[band] - 0.0001) / 0.0999);
        frame.levels[21 - band] = Math.log1p(300 * x) / Math.log(301);
      }
      frame.k = k;
      return frame;
    }
  }
  return { clamp, db, sample, FFT, STFT, frequency, fraction, interpolate, spectrum, mel, chroma, ACE, bands };
})();
if (typeof module !== 'undefined') module.exports = DSP;
