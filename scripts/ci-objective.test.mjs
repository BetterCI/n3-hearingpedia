import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { baseline, indices } from '../src/lib/ci-map.ts';
import { ciQuery, readCIQuery } from '../src/lib/ci-link.ts';
import {
  defaults,
  levels,
  averages,
  times,
  arrayReport,
  measure,
  growth,
  fit,
  quality,
  csv,
} from '../src/lib/ci-objective.ts';
import { pages, objective, tasks } from '../src/data/ci-objective.ts';
import {
  recovery,
  referenceTau,
  t0,
  intervals,
  spread,
  eabr,
  brainTimes,
  brainAverages,
} from '../src/lib/ci-objective-advanced.ts';

const near = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) < eps, `${a} differs from ${b}`);
test('Every task and related article resolves to a check room view', () => {
  const keys = new Set(pages.map(([k]) => k));
  assert.deepEqual(new Set(tasks.map((t) => t[2])), keys);
  assert.deepEqual(new Set(objective.readings.map((r) => r.view)), keys);
  for (const r of objective.readings)
    assert.ok(
      readFileSync(new URL('../src/content/concepts/' + r.slug + '.md', import.meta.url), 'utf8').includes(
        r.title,
      ),
    );
});
test('Query round trips the selected electrode and independent B program, never a measured threshold', () => {
  const p = baseline();
  Object.assign(p, { mu: 2, low: 480, high: 5100, redistribute: true });
  p.sites[2] = { on: false, t: 0, c: 100 };
  for (const i of indices) assert.deepEqual(readCIQuery(ciQuery(i, p)), { index: i, program: p });
  const incoming = readCIQuery(ciQuery(9, p));
  incoming.program.sites[2].t = 6;
  assert.equal(p.sites[2].t, 0);
  assert.deepEqual(readCIQuery(ciQuery(0)), { index: 0 });
});
test('Incomplete, out-of-bounds or crossed MAP parameters are ignored', () => {
  assert.equal(readCIQuery('?e=13&b=1-2-3').index, undefined);
  assert.equal(readCIQuery('?e=-1').index, undefined);
  assert.equal(readCIQuery('?e=1&b=bad').program, undefined);
  for (const patch of [{ mu: 0 }, { high: 10000 }, { low: 0 }, { low: 151 }, { high: 4010 }, { mu: 51 }])
    assert.equal(readCIQuery(ciQuery(3, { ...baseline(), ...patch })).program, undefined);
  const p = baseline();
  p.sites[5].c = 1;
  assert.equal(readCIQuery(ciQuery(1, p)).program, undefined);
});
test('Repeat impedance retains the first values, releases E4 and leaves E9 unavailable', () => {
  const after = { ...defaults, repeat: true },
    first = arrayReport(defaults),
    second = arrayReport(after);
  assert.deepEqual(
    first.map((v) => v.first),
    second.map((v) => v.first),
  );
  assert.equal(first.filter((v) => v.blocked).length, 2);
  assert.equal(second.filter((v) => v.blocked).length, 1);
  assert.equal(first[3].second, null);
  assert.ok(second[3].second < second[3].first);
  assert.equal(measure({ ...defaults, site: 3 }, 70), null);
  assert.ok(measure({ ...after, site: 3 }, 70).detected);
  assert.equal(growth({ ...after, site: 8 }), null);
});
test('Repeated traces are reproducible, independent and averaged sample by sample', () => {
  const r = measure(defaults, 70);
  assert.deepEqual(r, measure(defaults, 70));
  assert.notDeepEqual(r.a.net, r.b.net);
  assert.ok(r.detected);
  assert.ok(r.similarity >= 0.6);
  assert.equal(r.mean.length, times.length);
  assert.ok(r.mark.n >= 20 && r.mark.n <= 40 && r.mark.p >= 46 && r.mark.p <= 80);
  near(r.mean[r.mark.p] - r.mean[r.mark.n], r.mark.amp);
  r.a.trace.forEach((v, i) => {
    near(v.A - v.B + v.C - v.D, v.net);
    near(r.mean[i], (v.net + r.b.net[i]) / 2);
  });
});
test('The deterministic averaging model scales residual noise with the inverse square root of the number of repetitions', () => {
  const rms = (n) => {
    const t = measure({ ...defaults, averages: n }, 70).a.trace;
    return Math.sqrt(t.reduce((sum, v) => sum + (v.net - v.neural) ** 2, 0) / t.length);
  };
  near(rms(8) / rms(512), 8);
});
test('Incomplete masking removes part of the response. Mismatch is not mislabeled as neural amplitude', () => {
  const base = measure(defaults, 70),
    s = { ...defaults, leak: 60 },
    bad = measure(s, 70);
  base.a.trace.forEach((r, i) => near(r.net - bad.a.net[i], 0.6 * r.neural));
  for (const patch of [{ leak: 60 }, { mismatch: -20 }, { mismatch: 20 }]) {
    const s = { ...defaults, ...patch },
      g = growth(s);
    assert.ok(quality(s));
    assert.equal(g.first, null);
    assert.equal(g.result, null);
    assert.ok(g.rows.every((v) => !v.detected));
  }
});
test('AGF uses only eligible points, reports detection and intercept separately and lets the user omit points', () => {
  const g = growth(defaults);
  assert.equal(g.first, 50);
  assert.ok(g.result.threshold < g.first && g.result.threshold > 30);
  const reduced = growth(defaults, [50, 60, 70]);
  assert.equal(reduced.used.length, 2);
  assert.equal(reduced.first, g.first);
  assert.equal(reduced.result, null);
  assert.equal(growth({ ...defaults, site: 10 }).used.length, 1);
  assert.equal(growth({ ...defaults, site: 10 }).result, null);
});
test('A nonresponse across the range is not converted into the highest level or a zero threshold', () => {
  for (const n of averages) {
    const g = growth({ ...defaults, scenario: 2, averages: n });
    assert.ok(g.rows.every((r) => r.similarity < 0.6));
    assert.equal(g.first, null);
    assert.equal(g.result, null);
  }
});
test('Fit rejects degenerate or negative extrapolations and recovers a known line', () => {
  const points = [40, 60, 80].map((level) => ({ level, amp: (level - 30) * 4 }));
  assert.deepEqual(fit(points), { threshold: 30, slope: 4 });
  assert.equal(fit(points.slice(0, 2)), null);
  assert.equal(fit(points.map((r) => ({ ...r, amp: 10 }))), null);
  assert.equal(fit(points.map((r) => ({ ...r, level: 50 }))), null);
  assert.equal(fit(points.map((r) => ({ ...r, amp: r.amp + 300 }))), null);
});
test('Every available site returns finite readings over the entire stimulus range', () => {
  for (const scenario of [0, 1, 2])
    for (const site of indices) {
      const s = { ...defaults, scenario, site, repeat: true };
      const g = growth(s);
      if (!g) {
        assert.equal(site, 8);
        continue;
      }
      assert.deepEqual(
        g.rows.map((r) => r.level),
        levels,
      );
      for (const r of g.rows) assert.ok([r.noise, r.floor, r.mark.amp, ...r.mean].every(Number.isFinite));
    }
});
test('CSV includes measurement conditions and omits unavailable estimates', () => {
  const rows = csv(defaults, ['level', 'fit'], [[90, null]]).split('\r\n');
  assert.equal(rows.length, 2);
  assert.match(rows[1], /^1,E6,initial,128,0,0,90,$/);
});
test('Recovery uses the detected reference and reaches half amplitude after t0 + tau * ln(2)', () => {
  const a = recovery(defaults, 70, referenceTau);
  const slow = recovery(defaults, 70, 2 * referenceTau);
  near(a.amplitude, measure(defaults, 70).mark.amp);
  near(a.half, t0 + referenceTau * Math.LN2);
  near(slow.half - t0, 2 * (a.half - t0));
  assert.equal(a.rows[0].ratio, 0);
  a.rows.forEach((r, i) => {
    assert.equal(r.mpi, intervals[i]);
    near(r.ratio, r.standard);
    near(r.amp, a.amplitude * r.ratio);
    if (i > 0) assert.ok(r.ratio > a.rows[i - 1].ratio && r.ratio > slow.rows[i].ratio && r.ratio < 1);
  });
});
test('Recovery and SOE need a usable ECAP at the actual selected level', () => {
  for (const [patch, level] of [
    [{}, 30],
    [{ leak: 10 }, 70],
    [{ mismatch: -5 }, 70],
    [{ scenario: 2 }, 90],
    [{ site: 3 }, 70],
  ]) {
    const s = { ...defaults, ...patch };
    assert.equal(recovery(s, level, 1), null);
    assert.equal(spread(s, level, 1), null);
  }
});
test('SOE is symmetric about the probe and half-height crossings are in one-based electrode coordinates', () => {
  const s = { ...defaults, scenario: 1 };
  const g = spread(s, 70, 1.3);
  assert.equal(g.rows[s.site].ratio, 1);
  assert.equal(g.rows[s.site].amp, measure(s, 70).mark.amp);
  near(g.rows[3].ratio, g.rows[7].ratio);
  near(g.left + g.right, 12);
  assert.ok(g.left > 4 && g.left < 5);
  near(g.width, g.right - g.left);
  assert.ok(spread(s, 70, 2.1).width > g.width);
  near(spread(s, 90, 1.3).width, g.width);
});
test('Missing contacts and array edges cannot create imaginary SOE crossings', () => {
  const g = spread(defaults, 70, 1.3);
  assert.equal(g.rows[3].ratio, null);
  assert.equal(g.rows[3].amp, null);
  assert.equal(g.left, null);
  assert.equal(g.width, null);
  const after = { ...defaults, repeat: true };
  assert.ok(spread(after, 70, 1.3).width > 0);
  assert.equal(spread(after, 70, 2.6).right, null);
  for (const site of [0, 11]) assert.equal(spread({ ...defaults, site }, 70, 1.3).width, null);
});
test('eABR keeps the original artifact but finds repeated peaks only in the late windows', () => {
  const a = eabr(defaults, 70, 1024, 0),
    b = eabr(defaults, 70, 1024, 0.8);
  assert.equal(a.a.length, brainTimes.length);
  assert.notDeepEqual(a.a, a.b);
  assert.ok(a.mean[7] > 4);
  a.mean.forEach((v, i) => near(v, (a.a[i] + a.b[i]) / 2));
  for (const p of [a.early, a.late]) {
    assert.ok(p.mark.time > p.start && p.mark.time < p.end);
    assert.ok(p.similarity >= 0.65);
    near(a.mean[p.mark.index], p.mark.amplitude);
  }
  near(a.gap, a.late.mark.time - a.early.mark.time);
  near(a.early.mark.time, b.early.mark.time);
  near(b.gap - a.gap, 0.8, 0.12);
});
test('eABR averaging and detection are independent of ECAP, but still respect impedance flags', () => {
  const s = { ...defaults, scenario: 2, leak: 60, mismatch: 10, averages: 8 };
  assert.deepEqual(eabr(s, 70, 1024, 0), eabr(defaults, 70, 1024, 0));
  assert.equal(eabr({ ...defaults, site: 8, repeat: true }, 70, 1024, 0), null);
  for (const site of indices)
    for (const n of brainAverages)
      for (const level of [20, 30, 40]) {
        const g = eabr({ ...defaults, site, scenario: 1 }, level, n, 0);
        assert.equal(g.early.mark, null);
        assert.equal(g.late.mark, null);
        assert.equal(g.gap, null);
      }
});
