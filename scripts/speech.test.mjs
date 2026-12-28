import { prints, project, aperture } from '../src/museum/speech-shapes.ts';
import sharp from 'sharp';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fs, rms, tau } from '../src/lib/studio/core.ts';
import { frame } from '../src/lib/studio/dsp.ts';
import { pcm } from '../src/museum/media.ts';
import {
  methods,
  settings,
  defaults,
  speechSignal,
  atomicKey,
  blocks,
  boundaries,
  interrupted,
  reversed,
} from '../src/museum/speech-dsp.ts';
import { excerpts, speechLabels } from '../src/museum/speech-data.ts';

const peak = (x) => x.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
const signal = (freq, n = fs) =>
  Float32Array.from({ length: n }, (_, j) => 0.15 * Math.sin((tau * freq * j) / fs));
const power = (y, f) => {
  const { mag } = frame(y, 2048, 2048);
  const i = Math.round((f * 2048) / fs);
  return Math.max(...mag.slice(i - 2, i + 3));
};
function verify(y, x) {
  assert.equal(y.length, x.length);
  assert.ok(y.every(Number.isFinite));
  assert.ok(Math.abs(y[0]) + Math.abs(y.at(-1)) < 1e-8);
  assert.ok(peak(y) <= 0.72001);
  assert.ok(rms(y) > 0.02 && rms(y) <= 0.07301);
  assert.ok(Math.abs(rms(y) - 0.073) < 1e-6 || peak(y) > 0.71999);
}

for (const language of ['zh', 'en'])
  for (const { id } of excerpts) {
    test(id + '-' + language + ' / reference and 18 processed signals', () => {
      const stem = 'public/museum/listening/' + id + '-' + language;
      const clip = pcm(Uint8Array.from(readFileSync(stem + '.wav')).buffer);
      const tracks = JSON.parse(readFileSync(stem + '.json'));
      const input = { clip, tracks, en: language === 'en' };
      assert.equal(tracks.length, 3);
      assert.ok(
        tracks.every(
          (row) => row.length >= Math.ceil(clip.length / 80) && row.every((f) => f > 0 && f < fs / 2),
        ),
      );
      const baseline = clip.slice();
      const original = speechSignal(input, 'original');
      verify(original, clip);
      for (const k of methods) {
        assert.ok(settings[k].includes(defaults[k]));
        assert.ok(speechLabels[k].doi.startsWith('10.'));
        let prev;
        for (const p of settings[k]) {
          const sample =
            k === 'atomic'
              ? {
                  ...input,
                  atomicChannels: p,
                  clip: pcm(Uint8Array.from(readFileSync(atomicKey(stem, p) + '.wav')).buffer),
                }
              : input;
          const y = speechSignal(sample, k, p);
          verify(y, clip);
          assert.ok(rms(y.map((v, i) => v - original[i])) > 0.01, k);
          if (prev) assert.ok(rms(y.map((v, i) => v - prev[i])) > 0.002, k + ' ineffective setting ' + p);
          if (p === defaults[k]) assert.deepEqual(y, speechSignal(sample, k));
          prev = y;
        }
      }
      assert.deepEqual(clip, baseline);
    });
  }
test('Sine reconstruction selects moving resonance tracks in order', () => {
  const freqs = [500, 1500, 2500];
  const clip = signal(500).map(
    (v, i) => v + 0.12 * Math.sin((tau * 1500 * i) / fs) + 0.1 * Math.sin((tau * 2500 * i) / fs),
  );
  const tracks = freqs.map((f) => Array(201).fill(f));
  for (const p of settings.sine) {
    const y = speechSignal({ clip, tracks }, 'sine', p);
    freqs.forEach((f, k) => assert.ok(k < p ? power(y, f) > 8 : power(y, f) < 0.2));
  }
});
test('AtomicSound12 uses 3/32 by default and never falls back to the original', () => {
  assert.equal(defaults.atomic, 3);
  assert.equal(atomicKey('sine-zh'), 'sine-zh-atomic-3');
  assert.throws(() => atomicKey('sine-zh', 9));
  const clip = signal(620);
  assert.throws(() => speechSignal({ clip }, 'atomic'), /AtomicSound12/);
  assert.throws(() => speechSignal({ clip, atomicChannels: 1 }, 'atomic', 3), /AtomicSound12/);
});
test('Mosaic matches RMS of each tile including the partial last tile', () => {
  assert.equal(boundaries.length, 18);
  const x = signal(500, 13463).map((v, j) => v * (j < 3200 ? 0 : j / 13463));
  for (const ms of settings.mosaic) {
    const n = (ms * fs) / 1000,
      y = blocks(x, signal(600, x.length), n);
    for (let j = 0; j < x.length; j += n) {
      assert.ok(Math.abs(rms(y.subarray(j, j + n)) - rms(x.subarray(j, j + n))) < 1e-6);
      assert.ok(Math.abs(y[j]) + Math.abs(y[Math.min(j + n, x.length) - 1]) < 1e-7);
    }
  }
});
test('Noise vocoder retains the slow amplitude contrast without copying a pure carrier', () => {
  const clip = signal(900).map((v, i) => v * (i < fs / 2 ? 0.1 : 1));
  const y = speechSignal({ clip }, 'vocoder');
  assert.ok(rms(y.subarray(9600, 14400)) > 5 * rms(y.subarray(1600, 6400)));
  const mag = frame(y, 9600, 2048).mag.subarray(0, 1024);
  assert.ok(mag.filter((v) => v > peak(mag) * 0.2).length > 20);
});
test('Periodic gaps and segment boundaries', () => {
  const x = Float32Array.from({ length: fs + 311 }, (_, i) => 1 / (i + 1));
  for (const f of settings.interrupted) {
    const y = interrupted(x, f);
    for (let j = 0; j < fs; j++) {
      const t = (j * f) % fs;
      if (t > fs / 2) assert.ok(y[j] === 0);
      if (t > 0.004 * f * fs && t < fs / 2 - 0.004 * f * fs) assert.equal(y[j], x[j]);
    }
  }
  for (const ms of settings.reversed) {
    const n = (ms * fs) / 1000,
      y = reversed(x, ms);
    for (let j = 0; j < x.length; j += n) {
      const end = Math.min(x.length, j + n);
      assert.equal(y[j], 0);
      for (let k = 40; k < end - j - 40; k++) assert.equal(y[j + k], x[end - 1 - k]);
    }
  }
  assert.throws(() => speechSignal({ clip: x }, 'atomic', 99));
  assert.throws(() => speechSignal({ clip: new Float32Array(2048) }, 'original'));
});

test('Six distinct museum prints and registered light paths', async () => {
  const files = new Set();
  for (const key of methods) {
    const raw = readFileSync('public/museum/speech-' + key + '.webp');
    const info = await sharp(raw).metadata();
    assert.deepEqual([info.width, info.height, info.format], [720, 460, 'webp']);
    files.add(raw.toString('base64'));
    const { layers } = prints[key];
    let visible = 0;
    for (let k = 0; k < layers; k++)
      for (let i = 0; i <= 100; i++)
        for (let j = 0; j <= 10; j++) {
          const u = i / 100,
            v = j / 5 - 1;
          if (!aperture(key, u, v)) continue;
          const [x, y] = project(key, u, v, k);
          assert.ok(x > 0 && x < 720 && y > 0 && y < 460, key + ' light outside canvas at ' + x + ', ' + y);
          visible++;
        }
    assert.ok(visible > 500);
  }
  assert.equal(files.size, methods.length);
});
