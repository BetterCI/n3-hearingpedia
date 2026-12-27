import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { spatialLab, researchLabs } from '../src/data/research-labs.ts';
import { rms, db, fs } from '../src/lib/studio/core.ts';
import {
  lessons,
  direction,
  directions,
  nearest,
  mirror,
  wrap,
  methods,
  bursts,
  cues,
  divideSpeech,
  route,
  createSession,
  submit,
  simulate,
  rows,
  summary,
  releaseDifference,
  csv,
} from '../src/lib/spatial-hearing.ts';
import { geometry } from '../src/scripts/spatial-scene.ts';

const plan = { task: 'locate', repeats: 2, seed: 2026, comparison: 'itd', stim: 'noise', snr: -6, separation: 60 };
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, a + ' != ' + b);

test('Spatial room is discoverable from each lesson and real articles', () => {
  assert.ok(researchLabs.includes(spatialLab));
  assert.ok(existsSync('src/pages/lab/' + spatialLab.id + '.astro'));
  assert.deepEqual(new Set(spatialLab.readings.map((r) => r.view)), new Set(Object.keys(lessons)));
  for (const r of spatialLab.readings) assert.ok(existsSync('src/content/concepts/' + r.slug + '.md'));
});

test('Listener faces -Z, right is positive, mirror preserves lateral projection', () => {
  assert.deepEqual(direction(0), [0, 0, -1]);
  near(direction(90)[0], 1);
  near(direction(-90)[0], -1);
  near(direction(180)[2], 1);
  near(direction(0, 30, 2)[1], 1);
  for (let a = -180; a <= 180; a += 5) {
    near(direction(a)[0], direction(mirror(a))[0]);
    near(direction(a)[2], -direction(mirror(a))[2]);
    near(Math.hypot(...direction(a, 60, 2.4)), 2.4);
    near(wrap(mirror(mirror(a)) - a), 0);
    assert.ok(directions.includes(nearest(a)));
  }
  assert.equal(wrap(-340), 20);
  assert.equal(wrap(340), -20);
  assert.equal(nearest(-179), 180);
});

test('The pointer model inverts the same ground projection at all elevations on narrow and wide screens', () => {
  for (const [w, h] of [
    [250, 220],
    [760, 425],
  ])
    for (const top of [false, true])
      for (const elevation of [-45, 0, 15, 60]) {
        const map = geometry(w, h, { top, elevation });
        for (const az of directions)
          for (const radius of [1, 2.2, 3]) {
            const p = map.point(az, radius, elevation);
            assert.ok(p.x >= 0 && p.y >= 0 && p.x <= w && p.y <= h);
            const foot = map.point(az, radius * Math.cos((elevation * Math.PI) / 180));
            const recovered = map.locate(foot.x, foot.y);
            near(recovered.az, az);
            near(recovered.distance, radius);
          }
      }
});

test('Time and level cues have independent sign conventions and equal total energy', () => {
  for (const mode of ['both', 'itd', 'ild', 'none', 'conflict'])
    for (let a = -180; a <= 180; a += 5) {
      const {
        itd,
        ild,
        channels: [left, right],
      } = cues(a, mode);
      near((right.delay - left.delay) * 1e6, itd);
      near(db(left.gain / right.gain), ild);
      near(left.gain ** 2 + right.gain ** 2, 1);
      assert.ok(Math.abs(itd) <= 650 && Math.abs(ild) <= 12);
      if (mode === 'itd') near(ild, 0);
      if (mode === 'ild') near(itd, 0);
      if (mode === 'conflict') assert.ok(itd * ild <= 0);
      if (mode === 'none') near(Math.abs(itd) + Math.abs(ild), 0);
    }
  assert.equal(cues(-90, 'both').itd, 650);
  assert.equal(cues(90, 'both').ild, -12);
  assert.equal(cues(-90, 'conflict').ild, -12);
});

test('Four gated bursts, matched RMS and no excursions above peak budget', () => {
  for (const kind of ['noise', 'high', 'low']) {
    const x = bursts(kind, 712);
    assert.equal(x.length, 1.6 * fs);
    near(rms(x), 0.016);
    assert.ok(x.every((v) => Math.abs(v) < 0.12));
    assert.equal(rms(x.slice(0, 0.12 * fs)), 0);
    assert.equal(rms(x.slice(-0.16 * fs)), 0);
    for (let j = 0; j < 4; j++) {
      const pos = Math.round((0.13 + 0.33 * j) * fs);
      assert.ok(rms(x.subarray(pos, pos + 0.2 * fs)) > 0.01);
      near(rms(x.subarray(pos + 0.21 * fs, pos + 0.3 * fs)), 0);
    }
    assert.deepEqual(x, bursts(kind, 712));
  }
});
test('Complementary speech bands reconstruct the signal and route to the intended ears', () => {
  for (const cutoff of [500, 1400, 3000]) {
    const x = bursts('noise');
    const b = divideSpeech(x, cutoff);
    assert.ok(x.every((v, i) => Math.abs(v - b.lo[i] - b.hi[i]) < 1e-7));
    assert.equal(route(b, 'split')[0], b.lo);
    assert.equal(route(b, 'swap')[0], b.hi);
    assert.equal(rms(route(b, 'low')[1]), 0);
    assert.equal(rms(route(b, 'high')[0]), 0);
    assert.equal(route(b, 'full')[1], x);
  }
  assert.ok(rms(divideSpeech(bursts('low'), 1400).hi) < 0.0002);
  assert.ok(rms(divideSpeech(bursts('high'), 1400).lo) < 0.0002);
});

test('Paired directional trials share stimuli and simulations never replace real answers', () => {
  for (const comparison of Object.keys(methods)) {
    const p = { ...plan, comparison },
      a = createSession(p),
      b = simulate(p);
    assert.deepEqual(a.trials, b.trials);
    assert.deepEqual(simulate(p), b);
    assert.equal(a.answers.length, 0);
    const size = comparison === 'hrtf' ? 8 : 16;
    assert.equal(a.trials.length, 2 * size);
    for (let i = 0; i < a.trials.length; i += size)
      for (const az of directions) {
        const matches = a.trials.slice(i, i + size).filter((t) => t.az === az);
        assert.deepEqual(new Set(matches.map((t) => t.method)), new Set(['hrtf', comparison]));
        assert.equal(new Set(matches.map((t) => t.seed)).size, 1);
      }
    assert.match(csv(b), /demo,locate/);
    assert.ok(
      csv(b)
        .split('\r\n')
        .every((line) => line.split(',').length === 24),
    );
  }
  assert.throws(() => createSession({ ...plan, seed: 0 }));
  assert.throws(() => submit(createSession(plan), '40'));
});

test('Shortest arc, hemisphere crossings and exclusions at the two lateral directions', () => {
  const s = createSession({ ...plan, comparison: 'hrtf', repeats: 1 });
  for (const t of s.trials) submit(s, String(t.az === 135 ? -135 : t.az === 0 ? 180 : t.az));
  const a = rows(s);
  assert.equal(a.find((r) => r.az === 135).error, 90);
  assert.equal(a.find((r) => r.az === 180).error, 0);
  const [score] = summary(s);
  assert.equal(score.eligible, 6);
  assert.equal(score.confused, 1);
  near(score.mae, 270 / 8);
  near(score.rate, 0.75);
  assert.throws(() => submit(s, '0'));
  assert.equal(releaseDifference(s), null);
});

test('Spatial speech uses whole triplets, ordered token counts and paired percentage points', () => {
  const p = { ...plan, task: 'release' },
    s = createSession(p);
  assert.throws(() => createSession({ ...p, separation: 0 }));
  assert.throws(() => submit(s, '01'));
  assert.equal(s.trials.length, 4);
  for (const t of s.trials) {
    assert.equal(releaseDifference(s), null);
    submit(s, t.az ? t.target : String((+t.target[0] + 1) % 10) + t.target.slice(1));
  }
  const [a, b] = summary(s);
  near(a.wordRate, 2 / 3);
  near(b.wordRate, 1);
  assert.equal(releaseDifference(s), 100);
  assert.ok(
    csv(s)
      .split('\r\n')
      .every((line) => line.split(',').length === 24),
  );
  assert.doesNotMatch(csv(s), /NaN|undefined|null/);
});
