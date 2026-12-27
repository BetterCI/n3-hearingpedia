import type { SceneId } from '../data/scene.ts';
import { fs, gain, gate, level, random, sine, tau, type AudioTrack } from './studio/core.ts';

export interface Tone {
  start: number;
  end: number;
  hz: number;
  layer: number;
  accent: boolean;
}
export type Pair = [Float32Array, Float32Array];
export interface Stimulus {
  layers: Pair;
  tones: Tone[];
  duration: number;
  description: string;
  pan: number;
  // Both solo and mixed versions use the same gain.
  scale: number;
}
export function prepareSpeech(clip: Float32Array): Pair {
  if (clip.length !== fs * 6) throw Error('语音长度异常');
  return [level(clip.slice(0, fs * 3)), level(clip.slice(fs * 3))];
}
export function renderScene(
  id: SceneId,
  values: number[],
  seed: number,
  target: boolean,
  speech?: Pair,
): Stimulus {
  const [x, y, z] = values;
  const rand = random(seed);
  const tones: Tone[] = [];
  let layers: Pair;
  let description: string;
  function init(seconds: number) {
    const n = Math.round(seconds * fs);
    layers = [new Float32Array(n), new Float32Array(n)];
  }
  function tone(layer: number, hz: number, start: number, end: number, amplitude = 1, accent = false) {
    const buf = layers[layer];
    const last = Math.min(Math.round(end * fs), buf.length);
    if (start >= last / fs) return;
    tones.push({ layer, hz, start, end: last / fs, accent });
    for (let i = Math.round(start * fs); i < last; i++) {
      const t = i / fs - start;
      buf[i] += amplitude * sine(hz, t) * gate(t, last / fs - start, 0.006);
    }
  }
  if (id === 'grouping') {
    init(3.6);
    for (let rep = 0; rep < 4; rep++) {
      const t = 0.27 + 0.9 * rep;
      for (let k = 1; k <= 5; k++) {
        if (k === 3) tone(1, 600 * (1 + y / 100), t - x / 1000, t + 0.48);
        else tone(0, k * 200, t, t + 0.48);
      }
    }
    description = '200 Hz 基频 · 第三分音 ' + Math.round(600 * (1 + y / 100)) + ' Hz · 提前 ' + x + ' ms';
  } else if (id === 'coherence') {
    init(3);
    layers!.forEach((buf, k) => {
      for (let i = 0; i < buf.length; i++) {
        const t = i / fs,
          env = (1 + (z / 100) * Math.cos(tau * (t * y - (k * x) / 360))) / 2;
        buf[i] = sine(k ? 1200 : 400, t) * gate(t, 3) * env;
      }
    });
    description =
      '调制 ' + y + ' Hz · 相差 ' + x + '° · 理论包络零时延相关 ' + Math.cos((tau * x) / 360).toFixed(2);
  } else if (id === 'continuity') {
    init(3.6);
    const [pure, noise] = layers!;
    // Use the active intervals of the gated samples to set the requested RMS ratio.
    const gap = y / 1000;
    let tonePower = 0,
      noisePower = 0,
      count = 0;
    for (let i = 0; i < pure.length; i++) {
      const t = i / fs,
        phase = ((i + 0.4 * fs) % (0.8 * fs)) / fs;
      if (phase < gap) {
        noise[i] = (2 * rand() - 1) * gate(phase, gap, 0.004);
        noisePower += noise[i] ** 2;
        count++;
      } else {
        pure[i] = sine(500, t) * gate(phase - gap, 0.8 - gap, 0.004) * gate(t, 3.6);
        tonePower += pure[i] ** 2;
      }
    }
    const scale = gain(x) * Math.sqrt(tonePower / (pure.length - count) / (noisePower / count));
    for (let i = 0; i < noise.length; i++) noise[i] *= scale;
    description = '500 Hz 纯音 · 4 处空缺 · 每处 ' + y + ' ms';
  } else if (id === 'cocktail') {
    if (!speech) throw Error('需要两段语音');
    const ratio = gain(-y);
    layers = [speech[0], speech[1].map((v) => v * ratio)];
    description = (x ? '目标偏左 · 干扰偏右' : '两路均居中') + ' · 混合前信噪比 ' + y + ' dB';
  } else {
    const b = id === 'buildup' || id === 'attention';
    const step = (b ? z : y) / 1000;
    const low = id === 'streaming' ? z : 400;
    const high = low * 2 ** ((b ? y : x) / 12);
    const n = id === 'buildup' ? x : id === 'attention' ? 8 : id === 'switching' ? Math.ceil(z / (4 * step)) : 10;
    init(id === 'switching' ? z : n * step * 4);
    const hit = 1 + Math.floor(rand() * (n - 2));
    for (let group = 0; group < n; group++) {
      for (let pos = 0; pos < 3; pos++) {
        const layer = pos % 2;
        const accent = id === 'attention' && group === hit && pos === (target ? 1 : 2);
        const t = (group * 4 + pos) * step;
        tone(layer, layer ? high : low, t, t + 0.065, accent ? gain(x) : 1, accent);
      }
    }
    description = 'A ' + low + ' Hz · B ' + Math.round(high) + ' Hz · 每个音 65 ms';
  }
  const [left, right] = layers!;
  // Shared headroom keeps the reference tone level independent of the manipulated cue.
  let peak =
    id === 'continuity' ? 12 : id === 'attention' ? gain(10) : id === 'grouping' ? 5 : id === 'coherence' ? 2 : 1;
  for (let i = 0; i < left.length; i++) peak = Math.max(peak, Math.abs(left[i]) + Math.abs(right[i]));
  return {
    layers: layers!,
    tones,
    duration: left.length / fs,
    description,
    pan: id === 'cocktail' ? x / 100 : -1,
    scale: 0.2 / Math.max(peak, 1e-7),
  };
}

export function mix(s: Stimulus, solo: -1 | 0 | 1 = -1): AudioTrack {
  const [a, b] = s.layers;
  if (s.pan < 0) return [solo === -1 ? a.map((v, i) => v + b[i]) : s.layers[solo]];
  const angle = ((1 - s.pan) * Math.PI) / 4;
  const near = Math.cos(angle),
    far = Math.sin(angle);
  return [
    [near, far],
    [far, near],
  ].map(([l, r]) => a.map((v, i) => (solo === 1 ? 0 : l * v) + (solo === 0 ? 0 : r * b[i])));
}
