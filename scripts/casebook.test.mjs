import test from 'node:test';
import assert from 'node:assert/strict';
import { profiles, tests, casebook } from '../src/data/casebook.ts';
import {
  audiogram,
  tympanogram,
  emission,
  brainstem,
  toneRows,
  finding,
  openCase,
  viewTest,
  selectEvidence,
  pending,
  submit,
  progress,
  historyCSV,
} from '../src/lib/casebook.ts';

function ready(p) {
  const sheet = openCase(p);
  for (const test of p.keys) {
    viewTest(sheet, test);
    selectEvidence(sheet, test);
  }
  sheet.repeat = !!p.unstable;
  sheet.interpret = p.interpret.answer;
  sheet.plan = p.plan.answer;
  return sheet;
}
test('seven unique teaching cases cover every modality and each article lands on a known case', () => {
  assert.equal(profiles.length, 7);
  assert.equal(new Set(profiles.map((p) => p.id)).size, 7);
  assert.deepEqual(new Set(profiles.map((p) => p.start)), new Set(tests));
  for (const { caseId } of casebook.readings) assert.ok(profiles.some((p) => p.id === caseId));
  for (const p of profiles) {
    assert.equal(new Set(p.keys).size, 2);
    assert.ok(p.keys.includes(p.start));
    for (const test of tests) assert.doesNotMatch(finding(p, test, true), /undefined|NaN|null/);
    for (const item of [p.interpret, p.plan]) {
      assert.equal(new Set(item.options).size, 3);
      assert.ok(item.options[item.answer]);
    }
  }
});
test('case 01 distinguishes a low-frequency air–bone gap and a flat right-ear tympanogram', () => {
  const p = profiles[0];
  assert.deepEqual(audiogram(p, 'R')[1], { hz: 500, air: 40, bone: 10, gap: 30 });
  assert.equal(audiogram(p, 'L')[1].gap, 0);
  const r = tympanogram(p, 0);
  assert.equal(r.volume, 1.1);
  assert.equal(r.peak, null);
  assert.equal(r.width, null);
  assert.equal(r.compliance, null);
  assert.equal(tympanogram(p, 1).peak, -15);
});
test('case 02 has bilateral high-frequency changes in the two relevant tests', () => {
  const p = profiles[1];
  for (const [i, ear] of ['R', 'L'].entries()) {
    const a = audiogram(p, ear);
    assert.equal(a[4].gap, 5);
    assert.equal(a[4].air, 55 + i * 5);
    assert.equal(a[1].air, 15);
    const dp = emission(p, i, false);
    assert.equal(dp.hits, 3);
    assert.ok(dp.rows[4].snr < dp.rows[0].snr);
  }
});
test('case 03 requires a new left recording, preserves the initial record and leaves right independent', () => {
  const p = profiles[2],
    s = ready(p);
  const first = emission(p, 1, false);
  assert.equal(first.verdict, '先复测');
  assert.equal(first.quality, false);
  assert.deepEqual(emission(p, 0, false), emission(p, 0, true));
  assert.equal(emission(p, 1, true).hits, 5);
  assert.equal(emission(p, 1, true).quality, true);
  assert.deepEqual(emission(p, 1, false), first);
  s.repeat = false;
  assert.match(pending(p, s), /复测/);
  assert.equal(submit(p, s), undefined);
  s.repeat = true;
  assert.equal(submit(p, s).score, 4);
});
test('case 04 includes both elevated bone reference and a right-ear gap', () => {
  const p = profiles[3];
  assert.deepEqual(audiogram(p, 'R')[3], { hz: 2000, air: 65, bone: 35, gap: 30 });
  assert.equal(tympanogram(p, 0).peak, null);
  assert.ok(tympanogram(p, 1).compliance < 0.2);
});
test('case 05 differentiates 100 dB HL, no response at ceiling and untested bone conduction', () => {
  const p = profiles[4];
  const rows = audiogram(p, 'L');
  assert.deepEqual(rows[4], { hz: 4000, air: 100, bone: null, gap: null });
  assert.deepEqual(rows[5], { hz: 8000, air: null, bone: undefined, gap: null });
  assert.deepEqual(toneRows(p)[3].slice(-2), ['100', 'NR 100']);
  assert.deepEqual(toneRows(p)[4].slice(-2), ['NR 70', '—']);
  assert.match(brainstem(p, 1).summary, /上限 60/);
});
test('case 06 preserves emissions and does not convert undetected responses to thresholds', () => {
  const p = profiles[5];
  assert.equal(emission(p, 1, false).verdict, '通过');
  assert.equal(emission(p, 1, false).hits, 5);
  assert.ok(brainstem(p, 1).series.every((v) => v.expected === '未检出'));
  assert.equal(brainstem(p, 0).summary, '(20, 30] dB nHL');
});
test('simulated ABR traces and quality labels match all assigned boundaries', () => {
  for (const p of profiles)
    for (const ear of [0, 1]) {
      const r = brainstem(p, ear);
      assert.equal(r.series.length, 6);
      for (const row of r.series) {
        assert.equal(row.a.length, 241);
        assert.ok(row.residual <= 0.04);
        assert.equal(
          row.expected,
          p.onset[ear] !== null && row.level >= p.onset[ear] ? '可重复响应' : '未检出',
        );
      }
    }
});
test('only viewed reports may be selected and only two at a time', () => {
  const p = profiles[0],
    s = openCase(p);
  selectEvidence(s, 'abr');
  assert.equal(s.selected.length, 0);
  for (const t of tests) {
    viewTest(s, t);
    viewTest(s, t);
    selectEvidence(s, t);
  }
  assert.deepEqual(s.seen, tests);
  assert.deepEqual(s.selected, tests.slice(0, 2));
  selectEvidence(s, 'tone');
  selectEvidence(s, 'abr');
  assert.deepEqual(s.selected, ['tymp', 'abr']);
  assert.equal(submit(p, s), undefined);
  s.interpret = 1;
  assert.equal(submit(p, s), undefined);
  s.plan = 0;
  assert.equal(submit(p, s).score, 3);
});
test('scores lock on submit and subsequent reading cannot change the original evidence or viewing order', () => {
  for (const p of profiles) {
    const s = ready(p),
      result = submit(p, s);
    assert.equal(result.score, 4);
    assert.deepEqual(result.selected, p.keys);
    viewTest(
      s,
      tests.find((t) => !p.keys.includes(t)),
    );
    selectEvidence(s, p.keys[0]);
    assert.equal(result.seen.length, 2);
    assert.equal(submit(p, s), undefined);
  }
});
test('repeat attempts do not inflate completion or overwrite first answers, and export keeps each attempt', () => {
  const p = profiles[0],
    s = ready(p);
  s.plan = 1;
  s.interpret = 2;
  const log = [submit(p, s), ...profiles.map((p) => submit(p, ready(p)))];
  assert.deepEqual(progress(log), { completed: 7, firstScore: 26 });
  const rows = historyCSV(log).split('\r\n');
  assert.equal(rows.length, 9);
  assert.match(rows[1], /纯音测听 → 声导抗/);
  assert.match(rows[1], /"2","4"$/);
  assert.match(rows[2], /"4","4"$/);
});
