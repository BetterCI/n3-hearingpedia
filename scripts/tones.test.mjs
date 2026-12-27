import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from './research-check.mjs';
import { lessons, path } from '../src/lib/research/tones.ts';
import { init, crossing, byVariant, schedule } from '../src/lib/research/common.ts';
import { fs } from '../src/lib/studio/core.ts';
check('virtual-mandarin-tones', lessons);
test('Turn later and deeper, identical onset, ABX X matches the defined interval exactly', () => {
  const a = path(0, 180),
    b = path(6, 180);
  assert.equal(a[0], b[0]);
  assert.ok(Math.min(...a) > Math.min(...b));
  assert.ok(a.indexOf(Math.min(...a)) < b.indexOf(Math.min(...b)));
  const l = lessons[1],
    p = init(l);
  for (let variant = 0; variant < 4; variant++) {
    const t = { level: 3, variant, seed: 3 },
      wave = l.task.stimulus(p, t),
      i = l.task.correct(p, t);
    const n = fs * 0.4,
      k = i * (n + fs * 0.26);
    assert.deepEqual(wave.slice(k, k + n), wave.slice(-n));
    assert.notDeepEqual(wave.slice(0, n), wave.slice(n + fs * 0.26, n * 2 + fs * 0.26));
  }
});
test('A boundary requires an unambiguous crossing', () => {
  const data = (a) => a.map((proportion, x) => ({ proportion, x }));
  assert.ok(Math.abs(crossing(data([0.2, 0.6, 0.9])) - 0.75) < 1e-8);
  assert.equal(crossing(data([0.6, 0.7, 0.9])), null);
  assert.equal(crossing(data([0.2, 0.5, 0.5, 0.8])), null);
  assert.equal(crossing(data([0.2, 0.8, 0.3])), null);
  assert.equal(crossing(data([0.2, 0.5, 0.4])), null);
  assert.equal(crossing(data([0.9, 0.45, 0.1])), null);
  assert.equal(crossing(data([0.1, null, 0.9])), null);
  assert.equal(crossing(data([0.1, 0.5, 0.7])), 1);
  const stats = data([0, 0, 0, 0.5, 1, 1, 1]).map((s) => ({ ...s, n: 2 }));
  assert.match(lessons[0].task.interpret(null, stats), /至少完成/);
  assert.match(lessons[0].task.interpret(null, stats.map((s) => ({ ...s, n: 4 }))), /3.00 级/);
});
test('Depth and timing are crossed and missing cells are not zero reports', () => {
  const l = lessons[2], s = schedule(l.task, init(l), 2, 2026, true);
  for (const t of s.rows) t.choice = +(t.variant === 1);
  const result = byVariant(l.task, s);
  assert.equal(result.length, 4);
  for (const row of result.slice(1)) assert.deepEqual(row.slice(1), ['0.0% (n=2)', '100.0% (n=2)', '0.0% (n=2)']);
  s.rows = s.rows.filter((r) => r.variant !== 1 || r.level !== 20);
  assert.equal(byVariant(l.task, s)[1][2], '—');
});
