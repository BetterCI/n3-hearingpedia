import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeCurve, decodeCurve, examples } from '../src/lib/immittance.ts';
import {
  dpgram,
  standardDP,
  standardTE,
  primaries,
  sumOfSources,
  noiseOffset,
  transient,
  splitBuffers,
  times,
  detected,
  assess,
  measure,
  bilateral,
  report,
  recordKey,
} from '../src/lib/oae.ts';
const near = (a, b, epsilon = 1e-7) => assert.ok(Math.abs(a - b) < epsilon, a + ' vs ' + b);
const defaults = { example: 0, method: 'dp', ear: 0, stable: true, noise: 0, count: 64 };
const run = (p = {}) => measure({ ...defaults, ...p });
test('the optional tympanogram preserves the ear and curve parameters and discards invalid links', () => {
  for (const [i, curve] of examples.entries()) {
    const { volume, peak, height, sigma } = curve;
    assert.deepEqual(decodeCurve(encodeCurve(i % 2, curve)), {
      ear: i % 2,
      curve: { volume, peak, height, sigma },
    });
  }
  for (const raw of [
    null,
    '0,0,0,0,0',
    '1,1,0,1',
    '1,1,0,,80',
    '2,1,-100,1,50',
    '0,1,-400,1,70',
    '0,1,0,1,NaN',
    '0,1,0,1,70a',
  ]) {
    assert.equal(decodeCurve(raw), undefined);
  }
});
test('DPOAE reproduces figure 4 levels and differences at all six f2 values', () => {
  const rows = dpgram(standardDP);
  assert.deepEqual(
    rows.map((r) => r.hz),
    [1000, 1500, 2000, 3000, 4000, 6000],
  );
  assert.deepEqual(
    rows.map((r) => r.response),
    [-4, -5, -2, -7, -12, -8],
  );
  assert.deepEqual(
    rows.map((r) => r.floor),
    [-14, -15, -14, -16, -15, -18],
  );
  assert.deepEqual(
    rows.map((r) => r.snr),
    [10, 10, 12, 9, 3, 10],
  );
});
test('the primary ratio remaps the extraction frequency, preserving the teaching levels', () => {
  assert.deepEqual(primaries(1200, 1.2), { f1: 1000, f2: 1200, dp: 800 });
  near(dpgram(standardDP)[1].dp, 1000);
  const rows = dpgram({ ...standardDP, ratio: 1.35 });
  rows.forEach((v, i) => {
    assert.ok(v.dp < v.f1 && v.f1 < v.f2);
    near(v.dp, 2 * v.f1 - v.f2);
    near(v.snr, dpgram(standardDP)[i].snr);
  });
});
test('two-source phase changes the response without changing the noise floor', () => {
  near(sumOfSources(0), 1.8);
  near(sumOfSources(90), Math.sqrt(1.64));
  near(sumOfSources(180), 0.2);
  const [a] = dpgram(standardDP),
    [b] = dpgram({ ...standardDP, phase: 180 });
  near(b.response - a.response, 20 * Math.log10(1 / 9));
  near(a.floor, b.floor);
});
test('quadrupling the averages lowers the modeled random floor by 6.02 dB', () => {
  const change = 20 * Math.log10(0.5);
  near(noiseOffset({ count: 256, noise: 7 }), change + 7);
  near(dpgram({ ...standardDP, count: 256 })[2].snr, 12 - change);
  const a = transient(standardTE),
    b = transient({ ...standardTE, count: 256 });
  near(b.full.floor - a.full.floor, change);
  assert.ok(b.full.correlation > a.full.correlation);
  a.components.forEach((v, i) => near(b.components[i].floor - v.floor, change));
});
test('TE buffers use a half-open window, half sum, half difference, centred correlation and a 20 µPa reference', () => {
  const a = times.map((t, i) => (t >= 2 && t < 18 ? 10 + (i % 2 ? 20 : -20) : 5000));
  const b = times.map((t, i) => (t >= 2 && t < 18 ? -10 + (i % 2 ? 20 : -20) : 3000));
  const r = splitBuffers(a, b, standardTE);
  near(r.response, 0);
  near(r.floor, 20 * Math.log10(0.5));
  near(r.correlation, 1);
  near(r.mean[48], -20);
  near(r.difference[48], 10);
  near(
    splitBuffers(
      a,
      a.map((v) => -v),
      standardTE,
    ).correlation,
    -1,
  );
});
test('TE values are repeatable, recomputed from the combined signal, and sensitive to the window', () => {
  const a = transient(standardTE);
  assert.equal(a.components.length, 5);
  assert.equal(times.length, 480);
  assert.deepEqual(a.full, transient(standardTE).full);
  times.forEach((_, i) =>
    near(
      a.full.mean[i],
      a.components.reduce((s, c) => s + c.mean[i], 0),
    ),
  );
  const b = transient({ ...standardTE, start: 9 });
  assert.ok(b.components[4].response < a.components[4].response);
  near(a.full.correlation, 0.9448, 0.001);
  assert.ok([a.full, ...a.components].every((r) => Math.abs(r.correlation) <= 1));
});
test('screening distinguishes low SNR from weak response and evaluates unrounded, inclusive limits', () => {
  const edge = { response: -10, floor: -16, snr: 6 };
  assert.equal(detected(edge), true);
  assert.equal(detected({ ...edge, response: -10.001, floor: -16.001 }), false);
  assert.equal(detected({ ...edge, snr: 5.999, floor: -15.999 }), false);
  const quiet = { response: -12, floor: -8, snr: -4 };
  assert.equal(assess([edge, edge, edge, quiet, quiet], 'te', true).verdict, '通过');
  assert.equal(assess([edge, edge, edge, quiet, quiet, quiet], 'dp', true).verdict, '未通过');
});
test('recording quality is checked before issuing a screening outcome', () => {
  for (const method of ['dp', 'te']) {
    const loose = run({ method, stable: false, count: 256 });
    assert.ok(loose.hits >= loose.required);
    assert.equal(loose.verdict, '先复测');
    assert.equal(run({ method, noise: 18 }).verdict, '先复测');
    assert.equal(run({ method, noise: 0 }).verdict, '通过');
    assert.equal(bilateral([loose, run({ method, ear: 1 })]), '先复测');
  }
});
test('both methods support paired, asymmetric and attenuated examples', () => {
  for (const method of ['dp', 'te']) {
    for (const [example, expected] of [
      ['通过', '通过'],
      ['通过', '未通过'],
      ['未通过', '未通过'],
    ].entries()) {
      const pair = [0, 1].map((ear) => run({ method, example, ear }));
      assert.deepEqual(
        pair.map((p) => p.verdict),
        expected,
      );
      assert.equal(bilateral(pair), example === 0 ? '双耳通过' : '未通过');
    }
  }
});
test('an incomplete or mismatched pair never counts as a bilateral pass', () => {
  assert.equal(bilateral([run(), undefined]), '待完成双耳');
  for (const other of [{ ear: 1, method: 'te' }, { ear: 1, example: 2 }, { ear: 0 }]) {
    assert.equal(bilateral([run(), run(other)]), '条件不匹配');
  }
  const keys = [
    defaults,
    { ...defaults, ear: 1 },
    { ...defaults, method: 'te' },
    { ...defaults, example: 1 },
  ].map(recordKey);
  assert.equal(new Set(keys).size, 4);
});
test('CSV preserves snapshots, trial order, method-specific columns and quality flags', () => {
  const p = { ...defaults, stable: false };
  const a = measure(p);
  p.stable = true;
  const lines = report([a, measure(p), run({ method: 'te', ear: 1 })])
    .split('\r\n')
    .map((row) => row.split(','));
  assert.equal(lines.length, 18);
  assert.ok(lines.every((line) => line.length === lines[0].length));
  assert.deepEqual(lines[2].slice(7, 10), ['1500', '1250.00', '1000.00']);
  assert.deepEqual(lines[1].slice(15), ['0', '', '', '先复测']);
  assert.deepEqual(lines[7].slice(0, 5), ['2', '1', 'DPOAE', 'R', '1']);
  assert.equal(lines[13][3], 'L');
  assert.ok(lines[13][13]);
  assert.deepEqual(lines[13].slice(15), ['1', '2', '18', '通过']);
});
