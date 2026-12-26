import test from 'node:test';
import assert from 'node:assert/strict';
import {
  slots,
  cases,
  frequencies,
  minLevel,
  maxLevel,
  bounded,
  createSession,
  select,
  target,
  present,
  record,
  remove,
  submit,
  latest,
  canRecord,
  nextLevel,
  findMark,
  average,
  results,
  historyCSV,
  differences,
} from '../src/lib/audiometry.ts';
import { dimensions, pointAt, plot, imageFile, report } from '../src/lib/audiogram.ts';

function search(s) {
  for (let n = 0; n < 40; n++) {
    const t = present(s);
    const next = nextLevel(t);
    if (next === null) return t;
    s.level = next;
  }
  assert.fail('threshold search failed to converge');
}

for (const [id, c] of cases.entries()) {
  test('Both ears converge for ' + c.title, () => {
    const s = createSession('exam', id);
    for (const p of slots) {
      assert.equal(s.ear, p.ear);
      assert.equal(s.hz, p.hz);
      const expected = target(s);
      const t = search(s);
      const mark = record(s);
      if (expected === null) {
        assert.equal(t.heard, false);
        assert.equal(mark.level, maxLevel);
        assert.ok(mark.nr && !mark.repeated);
      } else {
        assert.equal(mark.level, expected);
        assert.ok(mark.repeated && !mark.nr);
        assert.equal(t.hits, 2);
      }
      assert.equal(canRecord(s), false);
    }
    assert.equal(s.marks.length, 12);
    assert.equal(differences(s).length, 0);
    assert.ok(submit(s));
    assert.equal(results(s).score, 100);
    assert.equal(results(s).hits, 12);
    assert.ok(report(s).includes(c.title));
    const old = structuredClone(s);
    remove(s);
    record(s);
    present(s);
    assert.equal(submit(s), false);
    assert.deepEqual(s, old);
  });
}
test('Only 5 dB ascents from a missed level count, not repeated or descending trials', () => {
  const s = createSession();
  const trials = [30, 20, 10, 5, 5, 0, 5, 5, 0, 5].map((level) => {
    s.level = level;
    return present(s);
  });
  assert.deepEqual(
    trials.map((t) => t.hits),
    [0, 0, 0, 0, 0, 0, 1, 1, 0, 2],
  );
  assert.equal(nextLevel(trials.at(-1)), null);
  assert.ok(canRecord(s));
  s.level = 20;
  assert.equal(latest(s), undefined);
  assert.equal(record(s), undefined);
  s.level = 0;
  present(s);
  assert.equal(canRecord(s), false);
});
test('Editing a point replaces its value and removal does not erase the log', () => {
  const s = createSession();
  present(s);
  record(s);
  select(s, 'R', 1000);
  assert.equal(s.level, 30);
  select(s, 'R', 1000, 5);
  present(s);
  record(s);
  assert.equal(s.marks.length, 1);
  assert.equal(s.log.at(-1).kind, 'replace');
  select(s, 'R', 1000);
  assert.equal(findMark(s).level, 5);
  remove(s);
  assert.equal(s.marks.length, 0);
  assert.equal(s.log.at(-1).kind, 'remove');
  assert.equal(historyCSV(s).split('\r\n').length, s.log.length + 1);
  assert.ok(
    historyCSV(s)
      .split('\r\n')
      .every((r) => r.split(',').length === 8),
  );
});
test('Unsubmitted exam never prints case or reference data in reports and plots', () => {
  const s = createSession('exam', 4);
  s.reveal = true;
  present(s);
  record(s);
  assert.equal(submit(s), false);
  assert.equal(differences(s).length, 0);
  for (const data of [report(s), historyCSV(s), imageFile(s), plot(s)]) {
    assert.ok(!data.includes(cases[4].title) && !data.includes(cases[4].review));
    assert.ok(!data.includes('参考 ·') && !data.includes('成绩 '));
  }
});
test('Missing or out-of-range values never count as numeric thresholds', () => {
  const s = createSession('exam', 4);
  assert.equal(average(s, 'L'), null);
  for (const { ear, hz } of slots) {
    select(s, ear, hz, maxLevel);
    present(s);
    record(s);
  }
  assert.ok(submit(s));
  assert.equal(results(s).hits, 2);
  assert.equal(results(s).score, 17);
  assert.equal(average(s, 'L'), 100);
  assert.equal(s.marks.find((m) => m.ear === 'L' && m.hz === 4000).nr, false);
  assert.equal(s.marks.find((m) => m.ear === 'L' && m.hz === 8000).nr, true);
  const nr = structuredClone(s);
  nr.marks.find((m) => m.ear === 'L' && m.hz === 500).nr = true;
  assert.equal(average(nr, 'L'), null);
});
test('Both SVG sizes map every grid point to the same frequency and level', () => {
  for (const small of [false, true]) {
    const d = dimensions(small);
    for (const hz of frequencies)
      for (let level = minLevel; level <= maxLevel; level += 5) {
        assert.deepEqual(pointAt(d.x(hz) / d.width, d.y(level) / d.height, small), { hz, level });
      }
    assert.equal(pointAt(0, 0, small), undefined);
  }
  assert.equal(bounded(-20), minLevel);
  assert.equal(bounded(120), maxLevel);
});
test('Scoring tolerates 5 dB and penalizes 10 dB. Practice hides references when unchecked', () => {
  const s = createSession();
  s.reveal = true;
  for (const delta of [0, 5, 10]) {
    s.level = target(s) + delta;
    present(s);
    record(s);
  }
  assert.equal(results(s).hits, 2);
  assert.ok(report(s).includes('参考'));
  assert.equal(differences(s)[2].diff, 10);
  s.reveal = false;
  assert.equal(differences(s).length, 0);
  assert.ok(!imageFile(s).includes('参考 ·'));
});
