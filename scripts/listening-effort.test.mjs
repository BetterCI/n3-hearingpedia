import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { effortLab, researchLabs } from '../src/data/research-labs.ts';
import {
  conditions,
  cost,
  createRun,
  csv,
  empty,
  groups,
  hits,
  kind,
  lessons,
  preview,
  simulate,
  stats,
  visualResult,
} from '../src/lib/listening-effort.ts';
import { pupilCsv, pupilData } from '../src/lib/effort-pupil.ts';

const config = { task: 'dual', A: -2, B: -10, repeats: 6, noise: 'steady', seed: 2026 };
const pupil = { offset: 0.35, amplitude: 0.15, peak: 2.8, blink: false, late: true };
const nearly = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' vs ' + b);
const probe = (side, ms) => ({
  ...empty(),
  cue: { side: 'right', delay: 920 },
  press: side ? { side, ms } : null,
});
const speak = (target, answer, recall, rating = null) => ({
  ...empty(),
  speech: { target },
  answer,
  recall,
  rating,
});

test('effort lab is discoverable and all concept links point to a module', () => {
  assert.ok(researchLabs.includes(effortLab));
  assert.ok(existsSync('src/pages/lab/' + effortLab.id + '.astro'));
  for (const { slug, view } of effortLab.readings) {
    assert.ok(lessons[view]);
    assert.ok(existsSync('src/content/concepts/' + slug + '.md'));
  }
});
test('preview repeats the same recording and noise seed, task reproducibility is independent of answers', () => {
  assert.deepEqual(preview('steady', 2), preview('steady', 2));
  assert.notEqual(preview('steady', 2).noiseSeed, preview('steady', 3).noiseSeed);
  const { steps } = createRun(config);
  assert.deepEqual(steps, simulate(config).steps);
  assert.notDeepEqual(steps, createRun({ ...config, seed: 2027 }).steps);
  for (const s of steps) {
    if (s.speech) {
      assert.equal(s.speech.snr, config[s.condition]);
      assert.match(s.speech.target, /^\d{3}$/);
      assert.equal(s.speech.phase, 'same');
    }
  }
});
test('every dual round has two speech baselines, two dual trials and one silent baseline', () => {
  const { steps } = createRun(config);
  assert.equal(steps.length, 30);
  for (let i = 1; i <= config.repeats; i++) {
    const block = steps.filter((s) => s.round === i);
    assert.deepEqual(block.map((s) => (s.condition ?? '') + kind(s)).sort(), [
      'Aboth',
      'Aspeech',
      'Bboth',
      'Bspeech',
      'visual',
    ]);
  }
  const cues = (condition) =>
    steps
      .filter((s) => s.cue && s.condition === condition)
      .map((s) => JSON.stringify(s.cue))
      .sort();
  for (const c of conditions) assert.deepEqual(cues(c), cues(null));
  const visual = steps.filter((s) => s.cue);
  assert.equal(visual.filter((s) => s.cue.side === 'left').length, 9);
  assert.ok(visual.every((s) => s.cue.delay >= 850 && s.cue.delay <= 2000));
});
test('only correctly timed, correct responses contribute to the median and costs retain the sign', () => {
  const rows = [
    probe(null),
    probe('right', null),
    probe('left', 99),
    probe('left', 310),
    probe('right', 1201),
    ...[100, 350, 450, 1200].map((t) => probe('right', t)),
  ];
  assert.deepEqual(rows.map(visualResult), [
    'miss',
    'early',
    'early',
    'wrong',
    'miss',
    'hit',
    'hit',
    'hit',
    'hit',
  ]);
  const s = stats(rows);
  assert.equal(s.rt, 400);
  assert.equal(s.visual, 9);
  assert.equal(s.correct, 4);
  assert.equal(s.early + s.wrong + s.missed, 5);
  assert.equal(stats(rows.slice(0, 5)).rt, null);
  assert.equal(cost(s.rt, 480), 20);
  assert.equal(cost(400, 320), -20);
  assert.equal(cost(null, 300), null);
  assert.equal(cost(0, 300), null);
  assert.equal(cost(310, null), null);
});
test('separate subjective ratings preserve 0 and do not fill in absent ratings', () => {
  const s = stats([speak('000', '0?0', '', 0), speak('003', '003', '', 10), probe('right', 300)]);
  assert.equal(s.rating, 5);
  assert.equal(s.words, 5);
  assert.equal(s.total, 6);
  assert.equal(s.groups, 1);
  assert.equal(stats([probe('left', 450)]).rating, null);
  const rated = simulate({ ...config, task: 'rating' });
  assert.equal(rated.rows.length, 12);
  assert.ok(rated.rows.every((r) => Number.isInteger(r.rating) && r.rating >= 0 && r.rating <= 10 && !r.cue));
});
test('recall lists are contiguous and retained items use only initially correct last digits', () => {
  const r = simulate({ ...config, task: 'recall' });
  assert.equal(r.rows.length, 36);
  for (let i = 0; i < r.rows.length; i += 3) {
    const list = r.rows.slice(i, i + 3);
    assert.equal(new Set(list.map((x) => x.condition)).size, 1);
    assert.equal(new Set(list.map((x) => x.round)).size, 1);
  }
  const rows = [speak('124', '114', '4'), speak('002', '002', '?'), speak('115', '11?', '5')];
  const s = stats(rows);
  assert.equal(s.eligible, 2);
  assert.equal(s.kept, 1);
  assert.equal(s.recalled, 2);
  assert.equal(s.remembered, 3);
  assert.equal(hits(rows[0]), 2);
  assert.equal(stats(rows.slice(2)).eligible, 0);
});
test('demo records are labeled and reproducible, CSV retains blank fields and leading zeros', () => {
  const demo = simulate(config);
  assert.deepEqual(demo, simulate(config));
  assert.equal(groups(demo).length, 5);
  assert.equal(groups(demo)[0].total, 0);
  assert.equal(groups(demo)[0].visual, 6);
  assert.equal(demo.source, 'demo');
  const r = createRun({ ...config, task: 'rating' });
  r.rows.push({ ...r.steps[0], ...empty(), answer: '00?', rating: 0 });
  const [header, row] = csv(r)
    .split('\r\n')
    .map((x) => x.split(','));
  assert.equal(row.length, header.length);
  const entry = Object.fromEntries(header.map((key, i) => [key, row[i]]));
  assert.equal(entry.source, 'real');
  assert.equal(entry.a1, '0');
  assert.equal(entry.a3, '?');
  assert.equal(entry.rating_0_10, '0');
  for (const key of ['arrow', 'button', 'rt_ms', 'visual_result', 'recall_correct']) assert.equal(entry[key], '');
  for (const line of csv(demo).split('\r\n').slice(1)) assert.equal(line.split(',').length, header.length);
});
test('pupil baseline correction removes the additive offset, with separate half-open analysis windows', () => {
  const x = pupilData(pupil),
    y = pupilData({ ...pupil, offset: -0.55 });
  nearly(x.B.baseline - y.B.baseline, 0.9);
  x.B.corrected.forEach((v, i) => nearly(v, y.B.corrected[i]));
  assert.equal(x.B.count, 50);
  nearly(x.B.peak, 0.15);
  assert.equal(x.B.at, 2.8);
  const early = pupilData({ ...pupil, late: false, peak: 2.5 });
  assert.equal(early.B.at, 2.45);
  assert.equal(early.A.at, 2);
  nearly(early.A.peak, 0.25);
});
test('simulated blinks stay missing in curves, means and CSV', () => {
  const p = { ...pupil, blink: true };
  const x = pupilData(p);
  assert.equal(x.B.count, 39);
  assert.equal(x.A.count, 50);
  assert.ok(x.B.peak < 0.15);
  const valid = x.B.corrected.slice(70, 120).filter((v) => v !== null);
  nearly(x.B.average, valid.reduce((a, b) => a + b, 0) / valid.length);
  const lines = pupilCsv(p)
    .split('\r\n')
    .slice(1)
    .map((line) => line.split(','));
  assert.equal(lines.length, 121);
  assert.equal(lines.filter((row) => !row[5] && !row[7]).length, 11);
  assert.equal(lines.filter((row) => row[2] === '1').length, 20);
  assert.equal(lines.filter((row) => row[3] === '1').length, 50);
});
