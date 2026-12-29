import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pieces } from '../src/data/history/catalog.ts';
import { tasks, soundIds, bellNames } from '../src/data/history/tasks.ts';
import { recordings } from '../src/data/history/guide.ts';
import { diagram } from '../src/lib/history-diagram.ts';
import {
  stringHz,
  ratio,
  gain,
  mode,
  delay,
  wheel,
  spectrum,
  earPeak,
  render,
} from '../src/lib/history-models.ts';
import { validate, checkPiece, checkMedia, area } from './verify-history.mjs';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) < tol, [a, b]);
test('Inventory and chronological boundaries distinguish publication from the event', () => {
  validate();
  assert.equal(area(-7000), 'history');
  assert.equal(area(0), 'unknown');
  for (const [date, fiction, expect] of [
    ['2000-12-31', false, 'history'],
    ['2001-01-01', false, 'gap'],
    ['2100-12-31', true, 'gap'],
    ['2101-01-01', false, 'invalid'],
    ['2101-01-01', true, 'future'],
  ]) {
    assert.equal(area(new Date(date).getUTCFullYear(), fiction), expect);
  }
  const p = pieces[1];
  assert.doesNotThrow(() => checkPiece(p)); // 1978, with later nomination metadata
  for (const change of [
    { sources: [] },
    { title: ['钟', ''] },
    { until: 2001 },
    { grades: 'A' },
    { grades: 'DCC-' },
    { sources: [['', '§1', 'https://example.org', '来源|source']] },
  ]) {
    assert.throws(() => checkPiece({ ...p, ...change }), /02/);
  }
  assert.throws(() => checkMedia({ ...recordings[0], licence: 'pending' }), /leaves/);
});
test('Length, equal ratios, pulse timings, and node placement', () => {
  near(stringHz(0.5), 2 * stringHz(1));
  assert.throws(() => stringHz(0));
  near(ratio(1) ** 12, 2, 1e-13);
  near(ratio(12), 2);
  const disc = wheel(600, 12, false);
  near(disc.rate, 120);
  near(disc.period, 1 / 120);
  const pairs = wheel(600, 12, true);
  near(pairs.times[1], 0.005);
  near(pairs.times[2], 1 / 60);
  near(pairs.period, 1 / 60);
  assert.throws(() => wheel(0, 12, true));
  assert.throws(() => wheel(600, 11, true));
  near(mode(0.5, 0.35, 2), 0);
  assert(earPeak(200) < earPeak(800));
});
test('Measured spectral amplitudes in the generated sound agree with fixed-gain model', () => {
  const sampleRate = 24000;
  // Window from 0.1 to 0.6 s gives integer cycles for all four tones, beyond fades.
  for (let i = 0; i < 4; i++)
    for (const removed of [false, true]) {
      const channel = render(10, i, Number(removed), sampleRate)[0];
      for (const [j, p] of spectrum(i, removed).entries()) {
        const expected = i === j && removed ? 0 : 0.095 / (j + 1) / Math.hypot(1, (p.f - 220 * (i + 1)) / 35);
        let sum = 0;
        for (let k = 2400; k < 14400; k++) sum += channel[k] * Math.sin((2 * Math.PI * k * p.f) / sampleRate);
        near(sum / 6000, expected, 1e-7);
      }
    }
  near(gain(255, 220), 1 / Math.sqrt(2));
});
test('Opposite paths change sign. Equal levels stay equal. Gain change is independent.', () => {
  near(delay(171.5), 0.5);
  near(delay(-171.5), -0.5);
  near(delay(0), 0);
  const [left, right] = render(14, 171.5, 0);
  const swapped = render(14, -171.5, 0);
  assert.deepEqual(left, swapped[1]);
  assert.deepEqual(right, swapped[0]);
  for (let i = 1000; i < 1300; i++) near(left[i], right[i + 12], 1e-7);
  const [l, r] = render(14, 0, 6);
  near(20 * Math.log10(r[1111] / l[1111]), 6, 0.00001);
});
test('Controls render at both ends in both languages. Every Bell has a distinct label.', () => {
  for (const p of pieces) {
    const n = +p.id,
      [, a, b] = tasks[n];
    for (const key of ['initial', 'min', 'max'])
      for (const l of [0, 1]) {
        const { svg, value } = diagram(n, a?.[key] ?? 0, b?.[key] ?? 0, l);
        assert(value.length && !/undefined|NaN|Infinity/.test(svg + value), p.id);
      }
  }
  assert.equal(new Set(bellNames.map((_, i) => diagram(2, i, 0, 1).value)).size, 65);
});
test('Bounded teaching signals, ramped edges and silence when both paths are off', () => {
  for (const n of soundIds) {
    const [, a, b] = tasks[n];
    for (const key of ['min', 'initial', 'max'])
      for (const audio of render(n, n === 11 ? 16 : (a?.[key] ?? 0), b?.[key] ?? 0)) {
        assert(
          audio.every((x) => Number.isFinite(x) && Math.abs(x) <= 0.160001),
          n + ' peak',
        );
        near(audio[0], 0);
        near(audio.at(-1), 0);
      }
  }
  assert(render(6, 0, 0)[0].every((x) => x === 0));
});
test('Each sound in the final room has a named licence and a playable PCM container', async () => {
  for (const r of recordings) {
    const wav = await readFile(new URL('../public/history/' + r.id + '.wav', import.meta.url));
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
    assert.equal(wav.readUInt32LE(24), 24000);
    assert.equal(wav.readUInt32LE(4), wav.length - 8);
    assert(wav.length > 24000);
  }
});
