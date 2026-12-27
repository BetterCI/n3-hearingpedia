import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { check } from './research-check.mjs';
import { lessons, gamma } from '../src/lib/research/models.ts';
import { carfacRms, carneySweep } from '../src/lib/research/model-samples.ts';
import { wave, sine, rms } from '../src/lib/studio/core.ts';
check('virtual-auditory-models', lessons);
test('Four-pole filter passes carrier, rejects remote frequencies and preserves linearity', () => {
  const a = wave(0.3, (t) => sine(1000, t));
  const b = wave(0.3, (t) => sine(2000, t));
  const filter = (x) => gamma(x, 1000, 130);
  assert.ok(Math.abs(rms(filter(a).slice(1600)) - 0.707) < 0.01);
  assert.ok(rms(filter(b).slice(1600)) < 0.01);
  assert.ok(Math.abs(rms(filter(a.map((v) => 2 * v))) / rms(filter(a)) - 2) < 0.0001);
});
test('CARFAC and Carney raw samples match the original site tables', () => {
  const f = 'docs/research/carfac-2026-11-06/figure-verification.json';
  if (existsSync(f)) assert.deepEqual(JSON.parse(readFileSync(f)).output_bm_rms, carfacRms);
  const slopes = lessons[2].view([-65, 1], 1).charts[1].lines[0].data;
  assert.deepEqual(
    slopes.map((x) => +x.toFixed(2)),
    [0.78, 0.63, 0.56, 0.51],
  );
  const table = readFileSync('public/code/carney/sweep.csv', 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((l) => l.split(',').map(Number));
  assert.deepEqual(carneySweep, table);
  assert.equal(table.length, 57);
  for (const i of [0, 1, 2]) assert.equal(lessons[3].view([i, 1, 0], 1).charts[0].x.length, 19);
});
