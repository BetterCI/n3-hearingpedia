import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from './research-check.mjs';
import { epochs, lessons, difference, powerMap, tracking } from '../src/lib/research/eeg.ts';
import { mean } from '../src/lib/studio/core.ts';
check('virtual-auditory-eeg', lessons);
test('Baseline correction, artifact flags and no usable trials are explicit', () => {
  const records = epochs(40, 0, 0, 19, 100);
  for (const r of records) {
    assert.ok(Math.abs(mean(r.y.slice(0, 50))) < 1e-9);
    assert.ok(r.blink && r.spread > 60);
  }
  const a = lessons[1].view([10, 100, 0, 2], 19);
  assert.equal(a.charts[0].lines.length, 1);
  assert.match(a.note, /没有可用试次/);
  assert.deepEqual(epochs(4, 5, 12, 13), epochs(8, 5, 12, 13).slice(0, 4));
});
test('MMN and P300 subtract the designated comparison and isolate the expected sign', () => {
  for (const positive of [true, false]) {
    const a = difference(positive, 6, 80, 0, 1, 13),
      b = difference(positive, 6, 80, 0, 0, 13);
    const idx = positive ? 138 : 97;
    assert.ok(Math.abs(a.delta[idx] - (positive ? 6 : -6)) < 0.2);
    assert.ok(b.delta[81] < a.delta[81] - 1);
    for (const y of [a.dev, a.comparison, a.delta, a.effect, b.dev, b.comparison, b.delta, b.effect])
      assert.ok(Math.abs(mean(y.slice(0, 50))) < 1e-12);
    assert.ok(a.delta.every((v, i) => Math.abs(v - a.dev[i] + a.comparison[i]) < 1e-10));
  }
});
test('Noise-free tracking recovers every selectable lag even at the minimum recording length', () => {
  for (let lag = 0; lag <= 250; lag += 10) {
    const x = tracking(lag, 0, 2, 1509);
    assert.equal(x.best, lag);
    assert.ok(Math.abs(Math.max(...x.curve) - 1) < 1e-12);
  }
});
test('Induced power remains while non-phase-locked activity averages out. Known lags recovered exactly.', () => {
  for (const locked of [true, false]) {
    const a = powerMap(10, locked, 36, 2026);
    const value = a.evoked[3][22] / a.total[3][22];
    assert.ok(locked ? value > 0.9 : value < 0.2);
    assert.ok(a.evoked.every((r, i) => r.every((v, j) => v <= a.total[i][j] + 1e-8)));
  }
  for (const lag of [0, 50, 120, 250]) assert.equal(tracking(lag, 0, 6, 2026).best, lag);
});
