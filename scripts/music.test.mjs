import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from './research-check.mjs';
import { lessons, contours, intervals, pulse, chord } from '../src/lib/research/music.ts';
import { fs, rms } from '../src/lib/studio/core.ts';
check('virtual-music-perception', lessons);
test('Mixtures at all formal detunings have matched RMS across harmonic counts', () => {
  const task = lessons[3].task;
  for (const hz of [200, 260, 400]) for (const k of [2, 5, 8]) for (const level of task.levels()) {
    const x = task.stimulus([hz, 0, k], { level });
    assert.ok(Math.abs(rms(x) - 1) < 1e-6);
    assert.ok(x.every((v) => Math.abs(v) * 0.045 < 0.2));
  }
});
test('Contour direction changes precisely once and transposition preserves all other steps', () => {
  for (let i = 1; i < 70; i++)
    for (const change of [true, false]) {
      const [a, b] = contours(310, 170, 6, change, i);
      const mismatches = a.slice(1).filter((v, j) => (v - a[j]) * (b[j + 1] - b[j]) < 0);
      assert.equal(mismatches.length, +change);
      assert.ok(Math.abs(b[0] / a[0] - Math.SQRT2) < 1e-8);
    }
});
test('Interval, beat and combined harmonic controls change only specified dimensions', () => {
  const [x, y] = intervals(300, 5, 40, -3);
  assert.ok(Math.abs(1200 * Math.log2((y[1] * x[0]) / y[0] / x[1]) - 40) < 1e-8);
  const a = pulse(300, 0),
    b = pulse(300, 50);
  assert.deepEqual(b.times, [0, 300, 600, 900, 1250, 1500, 1800]);
  assert.equal(a.wave.length, b.wave.length);
  assert.deepEqual(a.wave.slice(0, fs), b.wave.slice(0, fs));
  assert.deepEqual(a.wave.slice(fs * 1.4), b.wave.slice(fs * 1.4));
  const c = chord(260, 30, 5);
  assert.ok(Math.abs(rms(c.a) - rms(c.b)) < 1e-5);
  assert.ok(c.mix.every((v, i) => Math.abs(v - (c.a[i] + c.b[i]) / 2) < 1e-6));
});
