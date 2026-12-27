import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { speechInNoise } from '../src/data/research-labs.ts';
import {
  sets,
  maskerKeys,
  protocols,
  phaseKeys,
  offsets,
  nextTrial,
  respond,
  simulate,
  track,
  confusion,
  summarize,
  csv,
  fit,
  curvePoints,
  limit,
} from '../src/lib/speech-in-noise.ts';
import { checkBank, earCheck, render, stereo, length } from '../src/lib/speech-in-noise-audio.ts';
import { fs, db, rms } from '../src/lib/studio/core.ts';

const bytes = readFileSync('public/audio/speech-in-noise/mandarin.wav');
const bank = checkBank(
  Float32Array.from(
    new Int16Array(bytes.buffer, bytes.byteOffset + 44, (bytes.length - 44) / 2),
    (n) => n / 32768,
  ),
);
const defaults = { mode: 'fixed', noise: 'steady', phase: 'same', set: 'digits', snr: -6, repeats: 6, seed: 2026 };
const fresh = (mode) => ({ config: { ...defaults, mode }, source: 'real', rows: [] });
const miss = (t) => (t[0] === '0' ? '1' : '0') + t.slice(1);
const close = (a, b, epsilon = 1e-5) => assert.ok(Math.abs(a - b) < epsilon, a + ' != ' + b);

test('Articles, lesson anchors and 16 kHz mono recordings cover all 22 tokens and six interference clips', () => {
  assert.equal(bytes.readUInt32LE(24), fs);
  assert.equal(bytes.readUInt16LE(22), 1);
  assert.equal(bytes.readUInt16LE(34), 16);
  assert.throws(() => checkBank(bank.slice(0, -1)));
  assert.throws(() => checkBank(new Float32Array(bank.length)));
  for (const { view, slug } of speechInNoise.readings) {
    assert.ok(Object.hasOwn(protocols, view) || view === 'zodiac');
    assert.ok(existsSync('src/content/concepts/' + slug + '.md'));
  }
  for (const i of [0, 1]) {
    const ears = earCheck(i);
    assert.ok(rms(ears[i]) > 0);
    assert.equal(rms(ears[1 - i]), 0);
  }
});

test('Digital SNR, noise flanks, common peak, phase inversion and replay for all three maskers', () => {
  for (const noise of maskerKeys)
    for (const snr of [-24, -6, 16])
      for (const target of ['005', '鼠羊猪']) {
        const params = { target, noise, phase: 'same', noiseSeed: 3837, snr };
        const s = render(bank, params);
        const p = render(bank, { ...params, phase: 'inverted' });
        close(db(rms(s.speech.subarray(3200, -3200)) / rms(s.masker.subarray(3200, -3200))), snr);
        assert.equal(rms(s.speech.subarray(0, 3200)), 0);
        assert.ok(rms(s.masker.subarray(0, 3200)) > 0);
        assert.deepEqual(s.masker, p.masker);
        assert.deepEqual(s.speech, p.speech);
        const [a, b] = stereo(s);
        const [l, r] = stereo(p);
        assert.deepEqual(a, b);
        assert.deepEqual(l, a);
        assert.equal(l.length, length);
        const [n1, n2] = stereo(p, 'masker'),
          [s1, s2] = stereo(p, 'speech');
        assert.deepEqual(n1, n2);
        for (let i = 0; i < length; i++) {
          assert.ok(Math.abs(l[i]) <= 0.200001 && Math.abs(r[i]) <= 0.200001);
          if (i % 100 === 0) {
            close(l[i] + r[i], 2 * n1[i], 1e-7);
            close(l[i] - r[i], 2 * s1[i], 1e-7);
            close(s1[i], -s2[i], 1e-7);
          }
        }
      }
});

test('Schedules balance each block and avoid neighboring seeded first-digit runs', () => {
  for (const mode of Object.keys(protocols))
    for (const set of Object.keys(sets)) {
      const c = { ...defaults, mode, set };
      const a = simulate(c);
      assert.deepEqual(a, simulate(c));
      assert.notEqual(a.rows[0].target, simulate({ ...c, seed: 7 }).rows[0].target);
      assert.ok(a.rows.length <= limit(c));
      assert.equal(nextTrial(a), null);
      assert.ok(a.rows.every((r) => [...r.target, ...r.answer].every((k) => sets[set].includes(k))));
      assert.equal(new Set(a.rows.map((r) => r.noiseSeed)).size, a.rows.length);
      if (mode === 'maskers' || mode === 'curve') {
        const expected = mode === 'curve' ? offsets.map((v) => v + c.snr) : maskerKeys;
        for (let i = 0; i < a.rows.length; i += expected.length) {
          assert.deepEqual(
            new Set(a.rows.slice(i, i + expected.length).map((r) => (mode === 'curve' ? r.snr : r.noise))),
            new Set(expected),
          );
        }
      }
    }
  const rows = simulate({ ...defaults, mode: 'curve', repeats: 20 }).rows;
  assert.ok(rows.slice(1).filter((r, i) => r.target[0] === rows[i].target[0]).length < 25);
});

test('Scoring respects positions, missing self-ratings, leading zeros and source separation', () => {
  const run = fresh('fixed');
  assert.throws(() => respond(run, '12'));
  assert.throws(() => respond(run, '虎鼠猪'));
  const a = nextTrial(run);
  respond(run, miss(a.target), 0);
  respond(run, nextTrial(run).target);
  assert.deepEqual(summarize(run.rows), { groups: 1, hits: 5, rated: 1, estimate: 0, actual: 2 });
  const cells = confusion(run);
  assert.equal(
    cells.flat().reduce((v, n) => v + n),
    6,
  );
  assert.equal(
    cells.reduce((v, row, i) => v + row[i], 0),
    5,
  );
  assert.match(csv(run), /real,fixed,digits/);
  assert.match(csv(simulate(run.config)), /demo,fixed,digits/);
  assert.equal(run.rows.length, 2);
  assert.ok(
    csv(run)
      .split('\r\n')
      .every((line) => line.split(',').length === 22),
  );
});

test('Two independent staircases, reversal levels, caps and absent estimates', () => {
  const run = fresh('bild');
  let t;
  while ((t = nextTrial(run))) {
    const right = t.phase === 'same' && track(run.rows, t.phase).series.length % 2 === 0;
    respond(run, right ? t.target : miss(t.target));
  }
  const a = track(run.rows, 'same'),
    b = track(run.rows, 'inverted');
  assert.deepEqual(
    a.series.map((r) => r.snr),
    [-6, -10, -6, -8, -6, -8, -6],
  );
  assert.equal(a.threshold, -7);
  assert.equal(b.threshold, null);
  assert.equal(b.series.length, 24);
  assert.equal(b.turns.length, 0);
  assert.equal(b.series.at(-1).snr, 16);
  assert.throws(() => respond(run, '123'));
  const demo = simulate({ ...defaults, mode: 'bild' });
  for (const phase of phaseKeys) assert.ok(Number.isFinite(track(demo.rows, phase).threshold));
  const floor = fresh('srt');
  while ((t = nextTrial(floor))) respond(floor, t.target);
  assert.equal(floor.rows.at(-1).snr, -24);
  assert.equal(track(floor.rows, 'same').threshold, null);
});

test('Five levels support an in-range fit only when observations bracket 50%', () => {
  const curve = fresh('curve');
  assert.equal(fit(curve), null);
  let t;
  while ((t = nextTrial(curve))) respond(curve, t.target);
  assert.equal(fit(curve), null);
  assert.ok(curvePoints(curve).every((p) => p.n === 6));
  for (const row of curve.rows) row.hits = row.snr < -6 ? 3 : 0;
  assert.equal(fit(curve), null);
  const scored = simulate(curve.config);
  assert.ok(Math.abs(fit(scored).midpoint + 6) < 1);
  assert.equal(fit(simulate(defaults)), null);
});
