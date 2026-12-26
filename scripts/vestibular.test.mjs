import test from 'node:test';
import assert from 'node:assert/strict';
import { examples, views, questions, vestibular } from '../src/data/vestibular.ts';
import {
  nysTimes,
  gaze,
  slowVelocity,
  hitTimes,
  headImpulse,
  caloric,
  beats,
  evoked,
  vempTimes,
  csv,
} from '../src/lib/vestibular.ts';

const close = (v, x) => assert.ok(Math.abs(v - x) < 1e-9, `${v} differs from ${x}`);
test('All four studies have linked readings, reproducible scenarios and a quiz with a valid preset', () => {
  assert.deepEqual(new Set(vestibular.readings.map((r) => r.view)), new Set(views));
  for (const key of views) {
    const q = questions[key];
    assert.ok(examples[key][q.preset]);
    assert.ok(q.options[q.answer]);
    assert.equal(new Set(q.options).size, 3);
  }
});
test('Slow-phase slope has the opposite sign from the fast phase and converts milliseconds to seconds', () => {
  for (const period of [400, 500, 800])
    for (const fast of [1, -1])
      for (const speed of [4, 12, 24]) {
        const s = { period, fast, speed };
        assert.equal(gaze(s, 0).phase, '慢相');
        assert.equal(gaze(s, period - 20).phase, '快相');
        close(gaze(s, period).position, gaze(s, 0).position);
        close(slowVelocity(s, 50, 350), -fast * speed);
        close(slowVelocity(s, 350, 50), -fast * speed);
        close(slowVelocity(s, period + 15, period + 160), -fast * speed);
        assert.ok((gaze(s, period - 5).position - gaze(s, period - 45).position) * fast > 0);
        assert.ok(nysTimes.every((t) => Math.abs(gaze(s, t).position) <= 10));
      }
});
test('A repeated cursor time, crossing a reset and sampling a fast phase invalidate the velocity estimate', () => {
  const s = examples.nystagmus[0][1];
  for (const [a, b] of [
    [50, 50],
    [50, 455],
    [440, 500],
    [480, 490],
    [1500, 0],
  ])
    assert.equal(slowVelocity(s, a, b), null);
});
test('The head motion is 12 degrees and corrected gain is invariant to sweep direction and corrective timing', () => {
  for (const side of [-1, 1])
    for (const gain of [0.4, 0.6, 0.95, 1])
      for (const correction of ['early', 'late', 'off']) {
        const r = headImpulse({ side, gain, correction });
        close(r.rotation, 12 * side);
        close(r.gain, gain);
        close(r.unfiltered, correction === 'early' ? 1 : gain);
        close(r.residual, correction === 'off' ? 12 * side * (1 - gain) : 0);
        assert.equal(
          r.peakCorrection,
          correction === 'off' || gain === 1 ? null : correction === 'early' ? 164 : 254,
        );
        r.head.forEach((v, i) => {
          close(r.slow[i], -v * gain);
          close(r.eye[i], r.slow[i] + r.correction[i]);
          assert.ok(Math.abs(r.eye[i]) <= 450);
        });
        assert.equal(r.eye.length, hitTimes.length);
      }
});
test('Caloric side difference and directional bias use different pairings of absolute peak SPV', () => {
  assert.deepEqual(beats, [1, -1, -1, 1]);
  assert.deepEqual(caloric([30, 30, 10, 10]), {
    right: 60,
    left: 20,
    rightBeat: 40,
    leftBeat: 40,
    total: 80,
    side: 50,
    bias: 0,
  });
  assert.deepEqual(caloric([30, 10, 10, 30]), {
    right: 40,
    left: 40,
    rightBeat: 60,
    leftBeat: 20,
    total: 80,
    side: 0,
    bias: 50,
  });
  assert.equal(caloric([0, 0, 40, 0]).side, -100);
  assert.equal(caloric([0, 0, 40, 0]).bias, -100);
  assert.equal(caloric([0, 0, 0, 0]).bias, null);
  assert.equal(caloric([0, 0, 0, 0]).side, null);
});
test('Cervical waveforms peak at p13 and n23 and normalization removes simulated background contraction differences', () => {
  const s = examples.vemp[0][1],
    raw = evoked(s);
  close(raw.asymmetry, 100 / 3);
  assert.deepEqual(
    raw.sides.map((row) => row.amplitude),
    [100, 50],
  );
  for (const muscle of [10, 50, 100, 150]) {
    const r = evoked({ ...s, corrected: true, muscle });
    assert.equal(r.asymmetry, 0);
    for (const { values, amplitude } of r.sides) {
      close(Math.max(...values) - Math.min(...values), amplitude);
      close(values[vempTimes.indexOf(13)], 0.55);
      close(values[vempTimes.indexOf(23)], -0.45);
    }
  }
});
test('Zero contraction is invalid, distinct from absent model response under adequate contraction', () => {
  const s = examples.vemp[0][1];
  for (const corrected of [true, false]) {
    const r = evoked({ ...s, corrected, muscle: 0 });
    assert.equal(r.sides[1].valid, false);
    assert.equal(r.sides[1].amplitude, null);
    assert.equal(r.asymmetry, null);
    assert.equal(evoked({ ...s, corrected, response: 0 }).asymmetry, 100);
  }
});
test('Ocular traces are contralateral, n10 precedes p15 and cervical settings have no effect', () => {
  const s = examples.vemp[3][1];
  const r = evoked(s);
  assert.deepEqual(r, evoked({ ...s, muscle: 0, corrected: true }));
  assert.deepEqual(
    r.sides.map((v) => v.site),
    ['左眼下', '右眼下'],
  );
  for (const { values, amplitude } of r.sides) {
    close(Math.max(...values) - Math.min(...values), amplitude);
    close(values[vempTimes.indexOf(10)], Math.min(...values));
    close(values[vempTimes.indexOf(15)], Math.max(...values));
  }
});
test('CSV leaves undefined ratios empty and rounds floating point noise', () => {
  assert.equal(csv(['side', 'gain', 'bias'], [['左', 0.60000000000003, null]]), 'side,gain,bias\r\n左,0.6,');
});
