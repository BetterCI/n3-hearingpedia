import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { fs, rms } from '../src/lib/studio/core.ts';
import { frame } from '../src/lib/studio/dsp.ts';
import { pcm } from '../src/museum/media.ts';
import { works, fileFor } from '../src/museum/invisible-data.ts';
import { worldKeys, prints, project } from '../src/museum/speech-shapes.ts';

const dir = 'public/museum/invisible/';
const read = (name) => pcm(Uint8Array.from(readFileSync(dir + name + '.wav')).buffer);
function corr(a, b) {
  assert.equal(a.length, b.length);
  return a.reduce((s, v, i) => s + v * b[i], 0) / a.length / rms(a) / rms(b);
}
const section = (x, start, len) => x.slice(Math.round(start * fs), Math.round((start + len) * fs));
function band(x, f1, f2) {
  const { mag } = frame(x, 2048, 2048);
  return rms(mag.slice(Math.round((f1 * 2048) / fs), Math.round((f2 * 2048) / fs)));
}

test('All ten works have distinct prints, bilingual controls and valid mono stimuli', async () => {
  assert.deepEqual(
    works.map((w) => w.key),
    Array.from(worldKeys),
  );
  assert.deepEqual(
    [0, 1, 2].map((i) => works.filter((w) => w.wing === i).length),
    [2, 3, 5],
  );
  assert.equal(works.filter((w) => w.source).length, 7);
  const files = new Set();
  for (const w of works) {
    assert.match(w.doi, /^10\.\d+\//);
    const { width, height } = await sharp(dir + w.key + '.webp').metadata();
    assert.equal(width, 720);
    assert.equal(height, 460);
    for (let k = 0; k < prints[w.key].layers; k++)
      for (let j = 0; j < 100; j++) {
        const [x, y, z] = project(w.key, j / 100, 0, k);
        assert.ok(x > 0 && x < 720 && y > 0 && y < 460 && Number.isFinite(z), w.key);
      }
    for (const lang of w.speech ? ['zh', 'en'] : ['zh']) {
      const clips = w.sounds.map((labels, i) => {
        assert.ok(labels.every(Boolean));
        const stem = fileFor(w, i, lang);
        const x = read(stem);
        assert.ok(x.length >= fs && x.length <= 5 * fs);
        assert.ok(rms(x) > 0.009 && rms(x) < 0.071, stem);
        assert.ok(x.every((v) => Math.abs(v) < 0.72) && x[0] === 0 && x.at(-1) === 0);
        files.add(stem + '.wav');
        return x;
      });
      for (let i = 0; i < clips.length; i++)
        for (const x of clips.slice(i + 1)) assert.notDeepEqual(x, clips[i]);
    }
  }
  assert.equal(files.size, 51);
  assert.deepEqual(files, new Set(readdirSync(dir).filter((name) => name.endsWith('.wav'))));
});
for (const lang of ['zh', 'en']) {
  test(lang + ' / patch lengths, shifts, matched speech and reversed late energy', () => {
    const get = (k) => read(k + '-' + lang);
    for (const n of [30, 60, 120, 240, 480, 960]) {
      const x = get('quilt-' + n);
      assert.equal(x.length, 46080);
      assert.ok(Math.abs(corr(x, get('quilt-ref'))) < 0.35);
    }
    for (const voices of ['solo', 'pair']) {
      const a = get('harm-' + voices),
        b = get('jitter-' + voices);
      assert.ok(Math.abs(corr(a, b)) < 0.85);
      assert.ok(Math.abs(rms(a) / rms(b) - 1) < 0.03);
    }
    const ref = get('model-ref');
    assert.equal(ref.length, fs * 2.5);
    assert.ok(Math.abs(corr(get('model-fit'), ref)) < 0.2);
    const decay = get('room-decay'),
      reverse = get('room-reverse');
    assert.equal(decay.length, ref.length + 23999);
    assert.ok(rms(decay.slice(-fs / 2)) * 4 < rms(reverse.slice(-fs / 2)));
  });
}
test('Rain levels and texture, 2/2/1 s substitution and gaps', () => {
  const [fit, ref, noise] = ['fit', 'ref', 'noise'].map((k) => read('rain-' + k));
  for (const x of [ref, noise]) {
    assert.ok(Math.abs(rms(x) - rms(fit)) < 0.0001);
    assert.ok(Math.abs(corr(x, fit)) < 0.06);
  }
  const crest = (x) => x.reduce((a, b) => Math.max(a, Math.abs(b)), 0) / rms(x);
  assert.ok(crest(fit) > crest(noise) * 1.5);
  const [mask, gap, mute, full] = ['mask', 'gap', 'mute', 'full'].map((k) => read('crowd-' + k));
  assert.deepEqual(mask.slice(0, fs * 2), mute.slice(0, fs * 2));
  assert.deepEqual(section(mask, 2, 2), section(gap, 2, 2));
  assert.equal(rms(section(mute, 2, 2)), 0);
  for (const start of [1.8, 4]) assert.equal(rms(section(gap, start, 0.2)), 0);
  assert.ok(rms(section(mask, 2, 2)) > 2 * rms(section(mask, 0, 2)));
  assert.notDeepEqual(section(full, 2, 2), section(mask, 2, 2));
});
test('Repetition within a changing background', () => {
  const [a, b, c] = ['fixed', 'mixed', 'only'].map((k) => read('repeat-' + k));
  for (let j = 0; j < 6; j++) {
    const cut = (x) => section(x, 0.4 * j, 0.31);
    assert.deepEqual(cut(c), section(c, 0, 0.31));
    assert.ok(corr(cut(a), cut(c)) > 0.55);
    assert.ok(Math.abs(corr(cut(b), cut(c))) < 0.23);
    assert.equal(rms(section(a, 0.4 * j + 0.31, 0.09)), 0);
  }
});
test('Spectral completion only changes the middle band of the probe', () => {
  const [a, b, c] = ['empty', 'faint', 'full'].map((k) => read('spectrum-' + k));
  for (const x of [b, c]) assert.deepEqual(x.slice(0, 23200), a.slice(0, 23200));
  const energy = (x) => band(section(x, 1.45, 0.3), 1060, 1540);
  assert.ok(energy(a) < 0.02 * energy(c));
  assert.ok(Math.abs(energy(b) / energy(c) - 0.32) < 0.01);
  assert.ok(band(section(a, 0.43, 0.2), 1060, 1540) > energy(c));
});
test('Repeated strikes, decay and the different contact spectra', () => {
  const hits = ['metal', 'glass', 'wood', 'ceramic'].map((k) => read('hit-' + k));
  for (const x of hits) {
    assert.deepEqual(section(x, 0, 0.7), section(x, 0.75, 0.7));
    assert.ok(rms(section(x, 0.045, 0.03)) > 5 * rms(section(x, 0.38, 0.03)));
  }
  for (const speed of ['slow', 'fast']) {
    const roll = read('roll-' + speed),
      slide = read('slide-' + speed);
    assert.ok(Math.abs(corr(roll, slide)) < 0.6);
    assert.ok(band(roll, 3100, 6850) < band(slide, 3100, 6850));
  }
});
