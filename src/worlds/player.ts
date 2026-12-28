import { fs, gate, signal, sine } from '../lib/studio/core.ts';
import { pcm } from '../museum/media.ts';
import { speechIDs } from './scene.ts';
import type { Result } from './models.ts';
const banks = new Map<string, Promise<Float32Array[]>>();
export async function voices(root: string, lang: string) {
  if (!banks.has(lang))
    banks.set(
      lang,
      Promise.all(
        speechIDs.map(async (key) => {
          const response = await fetch(root + 'museum/listening/' + key + '-' + lang + '.wav');
          if (!response.ok) throw Error('Speech');
          return pcm(await response.arrayBuffer());
        }),
      ),
    );
  try {
    return await banks.get(lang)!;
  } catch (e) {
    banks.delete(lang);
    throw e;
  }
}
export async function decode(blob: Blob) {
  if (!blob.size || blob.size > 24 * 1024 * 1024) throw Error('Size');
  const render = new OfflineAudioContext(1, fs * 6, fs),
    src = render.createBufferSource();
  const clip = await render.decodeAudioData(await blob.arrayBuffer());
  src.buffer = clip;
  src.connect(render.destination);
  src.start();
  const audio = (await render.startRendering()).getChannelData(0);
  const n = Math.min(clip.length, audio.length);
  return audio.slice(0, n).map((s, i) => s * gate(i / fs, (n - 1) / fs, 0.02));
}
export function wav(r: Result, volume: number) {
  const n = r.ears[0].length,
    bytes = new ArrayBuffer(44 + n * 4),
    v = new DataView(bytes);
  function put(k: number, str: string) {
    for (const c of str) v.setUint8(k++, c.charCodeAt(0));
  }
  put(0, 'RIFF');
  put(8, 'WAVEfmt ');
  put(36, 'data');
  for (const [k, x] of [
    [4, 36 + 4 * n],
    [16, 16],
    [24, fs],
    [28, 4 * fs],
    [40, 4 * n],
  ])
    v.setUint32(k, x, true);
  for (const [k, x] of [
    [20, 1],
    [22, 2],
    [32, 4],
    [34, 16],
  ])
    v.setUint16(k, x, true);
  for (let i = 0; i < n; i++)
    for (let c = 0; c < 2; c++)
      v.setInt16(44 + i * 4 + c * 2, Math.round(32767 * volume * r.scale * r.ears[c][i]), true);
  return new Blob([bytes], { type: 'audio/wav' });
}
type Voice = { node: AudioBufferSourceNode; gain: GainNode; start: number; duration: number };
export class Player {
  context?: AudioContext;
  bus?: GainNode;
  current?: Voice;
  test?: AudioBufferSourceNode;
  volume = 0.24;
  offset = 0;
  loop = true;
  async unlock() {
    if (!this.context) {
      const c = (this.context = new AudioContext());
      this.bus = c.createGain();
      this.bus.gain.value = this.volume;
      this.bus.connect(c.destination);
    }
    await this.context.resume();
  }
  setVolume(value: number) {
    this.volume = value;
    if (this.context) this.bus!.gain.setTargetAtTime(value, this.context.currentTime, 0.015);
  }
  time() {
    if (!this.current) return this.offset;
    return Math.max(0, this.context!.currentTime - this.current.start) % this.current.duration;
  }
  fade(now: number) {
    if (!this.current) return;
    const { node, gain } = this.current;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.035);
    node.stop(now + 0.04);
    this.current = undefined;
  }
  play(r: Result) {
    const c = this.context!,
      node = c.createBufferSource(),
      gain = c.createGain();
    const buffer = c.createBuffer(2, r.ears[0].length, fs);
    r.ears.forEach((x, i) => buffer.getChannelData(i).set(x));
    node.buffer = buffer;
    node.loop = this.loop;
    node.connect(gain);
    gain.connect(this.bus!);
    const now = c.currentTime,
      offset = this.time() % buffer.duration;
    this.test?.stop();
    this.fade(now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(r.scale, now + 0.035);
    this.current = { node, gain, start: now - offset, duration: buffer.duration };
    node.onended = () => {
      node.disconnect();
      gain.disconnect();
      if (this.current?.node === node) {
        this.current = undefined;
        this.offset = 0;
        this.ended();
      }
    };
    node.start(now, offset);
  }
  ended = () => {};
  stop(reset = true) {
    this.offset = reset ? 0 : this.time();
    if (this.context) this.fade(this.context.currentTime);
    this.test?.stop();
    this.test = undefined;
  }
  check(ear: number) {
    const c = this.context!;
    this.stop();
    const b = c.createBuffer(2, fs * 0.54, fs);
    b.getChannelData(ear).set(signal(b.length, (i) => 0.11 * gate(i / fs, 0.54, 0.04) * sine(540, i / fs)));
    const src = (this.test = c.createBufferSource());
    src.buffer = b;
    src.connect(this.bus!);
    src.start();
  }
}
