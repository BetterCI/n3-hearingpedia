import test from 'node:test';
import assert from 'node:assert/strict';
import { cases, ears } from '../src/lib/audiometry.ts';
import {
  boneFrequencies,
  paths,
  refs,
  runFor,
  ladder,
  model,
  trial,
  nextProbe,
  save,
  automatic,
  plateau,
  nextMask,
  gap,
  ceiling,
  exportCSV,
} from '../src/lib/masking.ts';
import { pairedPlot, maskPlot, maskIndex, maskingReport } from '../src/lib/masking-figures.ts';

const original = { caseId: 4, ear: 'L', hz: 1000, path: 'bone' };
function fill(b, t) {
  const run = runFor(b, t);
  for (const mask of ladder(t)) automatic(run, mask);
  return run;
}

test('Both routes at all 50 case, ear and frequency combinations end in a finite search or a limit', () => {
  const book = new Map();
  let unreached = 0;
  cases.forEach((_, caseId) => {
    for (const ear of ears)
      for (const hz of boneFrequencies)
        for (const path of paths) {
          const t = { caseId, ear, hz, path };
          const run = fill(book, t);
          assert.equal(nextMask(run), undefined);
          const p = plateau(run);
          if (p) assert.equal(p.level, refs(t, ear)[path]);
          else unreached++;
          for (const row of run.points) {
            const threshold = model(t, row.mask).threshold;
            assert.equal(row.level, Math.min(ceiling[path], threshold));
            assert.equal(row.nr, threshold > ceiling[path]);
            assert.ok(row.probes.length > 0 && row.probes.length < 48);
            assert.equal(row.nr ? 0 : 2, row.probes.at(-1).repeats);
            assert.ok(row.probes.every((probe) => probe.level >= -10 && probe.level <= ceiling[path]));
          }
          for (const small of [true, false]) {
            assert.doesNotMatch(maskPlot(run, null, true, small), /NaN|Infinity|undefined/);
            assert.doesNotMatch(pairedPlot(book, t, small), /NaN|Infinity|undefined/);
          }
        }
  });
  assert.equal(book.size, 100);
  assert.ok(unreached > 0 && unreached < 100);
});
test('Cross hearing, plateau, overmasking, and same-ear air-bone gap are distinct', () => {
  const b = new Map(),
    r = runFor(b, original);
  assert.equal(automatic(r, null).level, 10);
  assert.equal(automatic(r, 35).phase, 'under');
  for (const mask of [45, 55, 65]) automatic(r, mask);
  assert.deepEqual(plateau(r), { start: 45, end: 65, level: 40 });
  assert.equal(automatic(r, 85).phase, 'over');
  assert.equal(plateau(r).level, 40);
  assert.equal(gap(b, original), null);
  fill(b, { ...original, path: 'air', hz: 500 });
  assert.equal(gap(b, original), null);
  const ac = fill(b, { ...original, path: 'air' });
  assert.equal(ac.points[0].level, 50);
  assert.equal(plateau(ac).level, 75);
  assert.equal(gap(b, original), 35);
  assert.equal(gap(b, { ...original, ear: 'R' }), null);
  r.points = r.points.filter((p) => p.mask !== 55);
  assert.equal(plateau(r), undefined);
  assert.equal(gap(b, original), null);
});
test('Repeated endpoints, missing baseline and missing intermediate levels cannot create a plateau', () => {
  const run = runFor(new Map(), original);
  [45, 45, 55, 65].forEach((m) => automatic(run, m));
  assert.equal(run.points.length, 3);
  assert.equal(plateau(run), undefined);
  automatic(run, null);
  assert.equal(plateau(run).level, 40);
  run.points[2].nr = true;
  assert.equal(plateau(run), undefined);
  run.points[2].nr = false;
  run.points[2].phase = 'over';
  assert.equal(plateau(run), undefined);
});
test('An inaudible signal at the simulated bone ceiling is not a 70 dB threshold', () => {
  const t = { ...original, hz: 4000 },
    run = fill(new Map(), t);
  assert.equal(run.points.at(-1).nr, true);
  assert.equal(run.points.at(-1).level, 70);
  assert.equal(plateau(run), undefined);
  assert.equal(nextMask(run), undefined);
  assert.throws(() => ladder({ ...original, hz: 8000 }));
});
test('Manual probing matches automatic, including at the same EML', () => {
  const r = runFor(new Map(), original),
    manual = [];
  let v = 30;
  while (v !== null) {
    const p = trial(original, 55, v, manual);
    v = nextProbe(original, p);
    if (v !== null) assert.equal(save(r, 55, manual), undefined);
  }
  const done = save(r, 55, manual);
  assert.equal(done.level, 40);
  assert.equal(done.probes.at(-1).repeats, 2);
  assert.deepEqual(done, automatic(r, 55));
});
test('CSV and HTML report only show the selected case. SVG selection works at both sizes', () => {
  const b = new Map();
  const r = fill(b, original);
  fill(b, { ...original, caseId: 0 });
  const csv = exportCSV(b, 4).split('\r\n');
  assert.equal(csv.length, 1 + r.points.reduce((n, p) => n + p.probes.length, 0));
  assert.ok(csv.every((row) => row.split(',').length === 15));
  const html = maskingReport(b, original);
  assert.ok(html.includes(cases[4].title) && !html.includes(cases[0].title));
  assert.match(html, /45–65 dB EML/);
  assert.equal(maskIndex(48 / 650, 10), 0);
  assert.equal(maskIndex(328 / 350, 10, true), 9);
});
