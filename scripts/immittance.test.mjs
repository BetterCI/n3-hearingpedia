import test from 'node:test';
import assert from 'node:assert/strict';
import {
  admittance,
  measures,
  examples,
  pressures,
  sweepCSV,
  patterns,
  routes,
  frequencies,
  trial,
  waveform,
  criterion,
  result,
  reflexCSV,
  completeSeries,
  low,
  high,
  step,
  absorb,
  stiffness,
  resonance,
  spectrum,
  quizOrder,
} from '../src/lib/immittance.ts';
function near(v, w, eps = 1e-6) {
  assert.ok(Math.abs(v - w) < eps, v + ' vs ' + w);
}
test('Fig 2: the original peak and two half-height crossings agree with the analytic width', () => {
  const a = examples[0],
    m = measures(a);
  near(admittance(a, 0), 1.7);
  near(admittance(a, 0, true), 1);
  assert.equal(m.volume, 0.7);
  assert.equal(m.peak, 0);
  near(m.width, 164.8, 0.05);
  for (const sign of [-1, 1]) near(admittance(a, (sign * m.width) / 2), 1.2);
});
test('changing ECV translates only the raw curve and preserves peak location and TW', () => {
  for (const c of examples.filter((p) => p.height)) {
    const raw = pressures.map((q) => admittance(c, q));
    assert.equal(pressures[raw.indexOf(Math.max(...raw))], c.peak);
    const v = { ...c, volume: c.volume + 0.6 };
    for (const q of pressures) {
      near(admittance(v, q, true), admittance(c, q, true));
      near(admittance(v, q) - admittance(c, q), 0.6);
    }
    const w = measures(v).width;
    near(w, measures(c).width);
    near(admittance(v, c.peak - w / 2, true), c.height / 2);
  }
});
test('flat traces retain ECV but never acquire an artificial peak or width', () => {
  const flat = examples.filter((c) => c.shape === 'B');
  assert.equal(new Set(flat.map((c) => c.volume)).size, 3);
  for (const c of flat) {
    assert.deepEqual(measures(c), { volume: c.volume, peak: null, compliance: null, width: null });
    assert.ok(pressures.every((q) => admittance(c, q, true) === 0));
    const data = sweepCSV(c, 0, 2).split('\r\n');
    assert.ok(data.slice(1).every((row) => row.endsWith(',,,')));
  }
});
test('sweep CSV retains ear, positive-to-negative scan order, units, peak and baseline', () => {
  const data = sweepCSV(examples[0], 1, 0).split('\r\n');
  assert.equal(data.length, 122);
  assert.equal(data[1].split(',')[3], '200');
  assert.equal(data.at(-1).split(',')[3], '-400');
  assert.equal(data[41], '1,L,226,0,1.70000,1.00000,0.7,0,1,164.84');
});
test('a single hit is not an ART, a repeated hit needs the lower miss', () => {
  const hit = trial(0, 0, 1, 85),
    negative = trial(0, 0, 1, 80);
  assert.ok(hit.detected && !negative.detected);
  assert.equal(result([negative, hit]).status, 'open');
  assert.equal(result([hit, hit]).status, 'open');
  assert.deepEqual(result([hit, negative, hit]), { status: 'threshold', level: 85 });
  assert.ok(Math.min(...waveform(hit, 2)) < -criterion);
  assert.ok(Math.min(...waveform(negative, 1)) > -criterion);
  assert.notDeepEqual(waveform(hit, 1), waveform(hit, 2));
});
test('two missed ceiling trials yield NR, with the threshold field empty in CSV', () => {
  const miss = trial(1, 3, 1, high),
    history = [miss, miss];
  assert.equal(result([miss]).status, 'open');
  assert.equal(result(history).status, 'absent');
  const records = Array.from({ length: 12 }, () => []);
  records[10] = history;
  const rows = reflexCSV(records, 1).split('\r\n');
  assert.equal(rows.length, 3);
  assert.equal(rows[2], '2,L,R,226,1000,2,100,0.003,0,absent,,100');
});
test('demonstration completes all 24 distinct combinations including threshold at ceiling', () => {
  assert.equal(new Set(routes.map((r) => [r.stim, r.probe].join(''))).size, 4);
  const outcomes = new Set();
  for (let p = 0; p < patterns.length; p++)
    for (let r = 0; r < routes.length; r++)
      for (let f = 0; f < frequencies.length; f++) {
        const list = [trial(p, r, f, 85)];
        completeSeries(list, p, r, f);
        const n = list.length,
          out = result(list);
        assert.notEqual(out.status, 'open');
        outcomes.add(out.status === 'absent' ? 'NR' : out.level);
        for (let l = low; l <= high; l += step)
          assert.equal(trial(p, r, f, l).detected, out.status === 'threshold' && l >= out.level);
        completeSeries(list, p, r, f);
        assert.equal(list.length, n);
      }
  assert.ok(outcomes.has(100) && outcomes.has('NR'));
});
test('Fig 4: the pressure slices shift the resonance and stay in the passive range', () => {
  near(stiffness(0, -120), 1 + 4 / 9);
  near(resonance(0, -120), 1201.85, 0.01);
  near(resonance(-120, -120), 1000);
  assert.equal(spectrum[0], 250);
  assert.equal(spectrum.at(-1), 8000);
  for (const q of pressures) {
    near(absorb(resonance(q, -120), q, -120), 1);
    for (const f of spectrum) {
      const x = absorb(f, q, -120);
      assert.ok(Number.isFinite(x) && x > 0 && x <= 1);
      near(x, absorb(f, -240 - q, -120));
    }
  }
});
test('each quiz covers all labels and three different flat traces without repetition', () => {
  for (let i = 0; i < 20; i++) {
    const list = quizOrder();
    assert.equal(new Set(list).size, 7);
    const labels = list.map((k) => examples[k].shape);
    assert.equal(new Set(labels).size, 5);
    assert.equal(labels.filter((l) => l === 'B').length, 3);
  }
});
