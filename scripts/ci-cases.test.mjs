import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ciCases, profiles, tests } from '../src/data/ci-cases.ts';
import { conditions, visits, visitFrom, speechPreset, listLength } from '../src/data/ci-visits.ts';
import { start, records, program, destination, exportAttempts } from '../src/lib/ci-cases.ts';
import { viewTest, selectEvidence, submit, progress, pending } from '../src/lib/case-session.ts';
import { readCIQuery } from '../src/lib/ci-link.ts';
import { wordList } from '../src/lib/speech-room.ts';

test('Every case has a unique fixed visit, two different report keys and a linked article', () => {
  assert.deepEqual(
    profiles.map((p) => p.id),
    visits.map((p) => p.id),
  );
  assert.equal(new Set(profiles.map((p) => p.id)).size, 6);
  assert.deepEqual(new Set(ciCases.readings.map((r) => r.caseId)), new Set(profiles.map((p) => p.id)));
  for (const r of ciCases.readings)
    assert.ok(
      readFileSync(new URL('../src/content/concepts/' + r.slug + '.md', import.meta.url), 'utf8').includes(
        r.title,
      ),
    );
  for (const p of profiles) {
    assert.equal(new Set(p.keys).size, 2);
    assert.ok(p.keys.every((k) => tests.includes(k)));
    assert.ok(p.keys.includes(p.start));
    for (const q of [p.interpret, p.plan]) assert.ok(q.options[q.answer] && q.reason);
    const r = records(p, true);
    for (const k of tests) assert.doesNotMatch(r.brief[k], /undefined|NaN/);
    assert.equal(r.setup.site, p.site);
  }
});
test('01 repeat restores E4, retains E9, and is required before submitting', () => {
  const p = profiles[0],
    s = start(p),
    before = records(p, false),
    after = records(p, true);
  for (const k of p.keys) {
    viewTest(s, k);
    selectEvidence(s, k);
  }
  s.interpret = 1;
  s.plan = 0;
  assert.match(pending(p, s), /复测/);
  assert.equal(submit(p, s), undefined);
  assert.equal(before.ecap, null);
  assert.equal(before.brain, null);
  assert.equal(before.soe, null);
  assert.equal(after.impedance[3].first, 24.6);
  assert.equal(after.impedance[3].value, 6.4);
  assert.equal(after.impedance[8].value, 0.52);
  assert.ok(after.impedance[8].blocked);
  assert.ok(after.ecap && after.brain && after.soe);
  assert.equal(after.b.sites[8].on, false);
  s.repeat = true;
  assert.equal(submit(p, s).score, 4);
});
test('02 one detected level cannot generate a fitted threshold or override T and C', () => {
  const g = records(profiles[1], false);
  assert.equal(g.ecap.first, 90);
  assert.equal(g.ecap.used.length, 1);
  assert.equal(g.ecap.result, null);
  assert.deepEqual(g.b.sites[10], { t: 24, c: 72, on: true });
  assert.equal(g.soe.width, null);
});
test('03 scalp peaks can be present while no ECAP and no normalized SOE can be reported', () => {
  const g = records(profiles[2], false);
  assert.equal(g.ecap.first, null);
  assert.equal(g.soe, null);
  assert.equal(g.brain.early.mark.time, 2.3);
  assert.equal(g.brain.late.mark.time, 4.32);
});
test('04 simulated speech scores stay fixed if the spread model changes', () => {
  const p = profiles[3],
    a = records(p, false),
    b = records({ ...p, sigma: 1.1 }, false);
  assert.equal(+a.soe.width.toFixed(2), 5.89);
  assert.ok(a.soe.width > b.soe.width);
  assert.deepEqual(a.speech, b.speech);
  assert.equal(a.speech[0].now.rate - a.speech[2].now.rate, 50);
});
test('05 map disablement does not create an impedance flag or an automatic gap when redistributing', () => {
  const g = records(profiles[4], false);
  assert.equal(g.bands[6], null);
  assert.equal(g.impedance[6].blocked, false);
  assert.equal(g.info.active, 11);
  assert.ok(g.info.gap < 1e-8);
  assert.ok(g.ecap.result);
});
test('06 reference is the prior program. Both visits preserve independent matched-condition scores', () => {
  const p = profiles[5],
    g = records(p, false);
  assert.deepEqual(
    [g.a, g.b].map((m) => m.sites[9].c - m.sites[9].t),
    [55, 24],
  );
  assert.equal(g.speech[2].now.hits - g.speech[2].before.hits, -1);
});
test('Case links transmit the correct program, retest, probe, wave level and list without changing the original', () => {
  for (const p of profiles) {
    const s = start(p),
      r = records(p, true);
    for (const t of tests) {
      viewTest(s, t);
      const target = destination(p, s, r);
      assert.equal(visitFrom(target.query).id, p.id);
      if (t === 'speech') {
        for (const previous of p.previous ? [true, false] : [false])
          for (let i = 0; i < conditions.length; i++) {
            const q = destination(p, { ...s, condition: i, previous }, r).query;
            const preset = speechPreset(q);
            assert.equal(preset.hits, (previous ? p.previous : p.words)[i]);
            assert.equal(wordList(preset.hits, listLength).filter((x) => x.correct).length, preset.hits);
          }
      } else {
        const { index, program: b } = readCIQuery(target.query);
        assert.equal(index, p.site);
        assert.deepEqual(b, r.b);
        assert.equal(new URLSearchParams(target.query).has('repeat'), r.setup.repeat);
        b.sites[0].t = 0;
        assert.deepEqual(program(p), r.b);
      }
    }
    const wave = destination(p, { ...s, active: 'ecap', wave: true, level: 80 }, r);
    assert.equal(wave.hash, 'ecap');
    assert.equal(new URLSearchParams(wave.query).get('level'), '80');
  }
  assert.equal(speechPreset('?ci=99&condition=3'), undefined);
  assert.equal(speechPreset('?ci=01&condition=-9&visit=previous').hits, 38);
});
test('Assessment locks first answers, supports retries, and exports every attempt', () => {
  const log = [];
  for (const p of [...profiles, profiles[0]]) {
    const s = start(p);
    s.repeat = !!p.repeatPrompt;
    selectEvidence(
      s,
      p.keys.find((k) => k !== p.start),
    );
    assert.equal(s.selected.length, 0);
    for (const k of p.keys) {
      viewTest(s, k);
      selectEvidence(s, k);
    }
    s.interpret = p.interpret.answer;
    s.plan = log.length === 0 ? 1 : p.plan.answer;
    log.push(submit(p, s));
    assert.equal(submit(p, s), undefined);
  }
  assert.deepEqual(progress(log), { completed: 6, firstScore: 23 });
  assert.equal(exportAttempts(log).split('\r\n').length, 8);
  assert.match(exportAttempts(log), /电极阻抗 → 调机方案/);
});
