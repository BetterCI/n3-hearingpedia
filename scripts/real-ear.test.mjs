import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bands,
  exercises,
  neutral,
  mapping,
  score,
  exportCSV,
  reference,
  pressure,
  firstMinimumMM,
  firstMinimumHz,
  conversion,
  tolerance,
} from '../src/lib/real-ear.ts';

const near = (a, b, epsilon = 1e-6) => assert.ok(Math.abs(a - b) < epsilon, a + ' vs ' + b);
test('Figure 1 uses matching inputs for the 2 kHz gain references', () => {
  const v = reference(65, 0)[3];
  assert.deepEqual(v, { hz: 2000, reug: 9, reag: 24, reig: 15, reur: 74, rear: 89 });
  for (const level of [45, 65, 75])
    for (const delta of [-10, 0, 10]) {
      const line = reference(level, delta);
      for (const p of line) {
        assert.equal(p.rear - p.reur, p.reig);
        assert.equal(p.rear - level, p.reag);
        assert.equal(p.reur - level, p.reug);
      }
      assert.equal(line[3].reig, 15 + delta);
    }
});
test('Figure 2 produces the first 6 kHz notch and no notch without reflection', () => {
  const d = firstMinimumMM(6000);
  near(d, 14.3, 0.02);
  near(firstMinimumHz(d), 6000);
  near(pressure(6000, d, 0.8), 20 * Math.log10(1 / 9));
  near(pressure(6000, 2 * d, 0.8), 0);
  for (const f of [500, 1000, 6000, 10000]) {
    near(pressure(f, 14.3, 0), 0);
    near(pressure(f, 0, 0.95), 0);
    assert.ok(Number.isFinite(pressure(f, d, 0.95)));
  }
  assert.equal(firstMinimumHz(0), Infinity);
});
test('Figure 3 separates the overall level from each band and reproduces the original curves', () => {
  const m = mapping(0, neutral());
  assert.deepEqual(
    m[1].map((p) => p.input),
    [55, 54, 49, 44, 39, 35],
  );
  assert.deepEqual(
    m[1].map((p) => p.target),
    [67, 72, 76, 78, 81, 79],
  );
  assert.deepEqual(
    m.map((row) => row.map((p) => p.response)),
    [
      [61, 66, 68, 68, 69, 68],
      [67, 71, 74, 74, 75, 74],
      [73, 77, 80, 81, 82, 81],
    ],
  );
  for (let i = 0; i < bands.length; i++) assert.equal(m[2][i].target - m[0][i].target, 10);
  const s = score(m);
  assert.equal(s.total, 18);
  assert.equal(s.worst.hz, 4000);
  assert.equal(s.worst.level, 55);
  assert.equal(s.worst.error, -7);
});
test('gain shifts all inputs, balance changes only the extreme levels, other bands do not move', () => {
  const p = neutral(),
    before = mapping(0, p);
  p[4].gain = 5;
  p[4].balance = 2;
  const after = mapping(0, p);
  assert.deepEqual(
    after.map((r, i) => r[4].response - before[i][4].response),
    [7, 5, 3],
  );
  for (let i = 0; i < 3; i++)
    assert.deepEqual(
      after[i].filter((p) => p.hz !== 4000),
      before[i].filter((p) => p.hz !== 4000),
    );
  assert.deepEqual(neutral()[4], { gain: 0, balance: 0 });
});
test('a matched midpoint or a null mean can hide large residuals', () => {
  const m = mapping(1, neutral());
  assert.equal(score([m[1]]).rms, 0);
  assert.ok(score(m).hits < 18);
  const s = score(mapping(2, neutral()));
  assert.equal(s.mean, 0);
  near(s.rms, Math.sqrt(56 / 3));
  assert.equal(s.hits, 6);
});
test('all three exercises can be completed with the available controls', () => {
  exercises.forEach((exercise, j) => {
    const p = neutral();
    for (let i = 0; i < bands.length; i++) {
      const { errors } = exercise;
      p[i].gain = -errors[1][i];
      p[i].balance = Math.round((errors[2][i] - errors[0][i]) / 2);
      assert.ok(Math.abs(p[i].gain) <= 10 && Math.abs(p[i].balance) <= 4);
    }
    const result = score(mapping(j, p));
    assert.equal(result.hits, 18);
    assert.ok(result.rms <= tolerance);
  });
});
test('CSV contains all 18 cells in input order, including direction, adjustments, and result', () => {
  const p = neutral();
  p[4].gain = 5;
  p[4].balance = 2;
  const rows = exportCSV(mapping(0, p), 0).split('\r\n');
  assert.equal(rows.length, 19);
  assert.ok(rows.every((r) => r.split(',').length === 12));
  assert.equal(rows[5], '1,55,4000,29,66,76,69,5,2,76,0,1');
  assert.equal(rows[18], '1,75,6000,45,70,84,81,0,0,81,-3,0');
});
test('Figure 4 adds RECD toward the ear and subtracts it toward the coupler', () => {
  assert.deepEqual(conversion(80, 92, 5), { ear: 85, couplerTarget: 87 });
  assert.deepEqual(conversion(80, 92, 12), { ear: 92, couplerTarget: 80 });
  for (const d of [-5, 0, 5, 20]) {
    const { ear } = conversion(70, 85, d);
    assert.equal(conversion(70, ear, d).couplerTarget, 70);
  }
});
