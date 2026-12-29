import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Box3, Mesh, Vector3 } from 'three';
import { devices } from '../src/data/history/archive.ts';
import { models, modelFor, parameter, local } from '../src/lib/history-instruments/models.ts';
import { createRig } from '../src/lib/history-instruments/build.ts';

// Comparison readings rounded independently to four decimal places. Half of one
// final digit plus 1e-9 accommodates rounding of the analytic references.
const reference = [
  180, 3, 343, 100, 1.8, 440, 83.3333, 2.5992, 68, 1.8, 31.6228, 6, 0, 1000, 1000, 0, 0, 8, 0.5774, 81.4506,
  100, 5, 0.5176, 228.6667, 0, 2, 76.6044, -6, 2.5, 0, 0, 34.202, 4, 400, 15, -20, 25, 1, 15, 229.5, 4, 25.5,
  85.7143, 1, 0, 15, 5, 86.6667, 35, 4000, 15, 10.1428, 0, 1.1765, 16.6667, -0.9511, 12.495, 87.5,
];
function snapshot(rig) {
  const hash = createHash('sha256');
  rig.root.traverseVisible((o) => {
    if (o instanceof Mesh) {
      assert(o.matrixWorld.elements.every(Number.isFinite));
      hash.update(
        JSON.stringify([
          o.geometry.type,
          o.material.name,
          o.matrixWorld.elements,
          o.geometry.drawRange.count,
        ]),
      );
      hash.update(Buffer.from(o.geometry.attributes.position.array.buffer));
    }
  });
  return hash.digest('hex');
}
test('Stable catalogue, independent geometry, two non-empty bilingual captions per parameter', () => {
  assert.equal(models.length, 58);
  const seen = new Set();
  devices.forEach((d, i) => {
    const m = modelFor(d.key);
    assert.equal(m.no, i + 1);
    assert.equal(new Set(m.parts).size, 3);
    for (const key of [...m.parts, m.lesson, m.knob, m.result])
      for (const l of [0, 1]) assert(local(key, l).length);
    const r = createRig(m);
    seen.add(snapshot(r));
    r.dispose();
  });
  assert.equal(seen.size, 58);
  assert.throws(() => modelFor('missing'));
});
for (const m of models)
  test('3D ' + m.key + ' / fit, motion, explosion, reference and reset', () => {
    const r = createRig(m);
    assert(r.motion.length);
    const start = snapshot(r);
    for (const p of r.parts) {
      const bounds = new Box3().setFromObject(p);
      assert(!bounds.isEmpty());
      assert(
        bounds
          .getSize(new Vector3())
          .toArray()
          .every((x) => x > 0 && x < 20),
      );
    }
    assert.throws(() => parameter(m, NaN));
    assert.throws(() => parameter(m, m.max + m.step));
    assert.throws(() => parameter(m, m.min - m.step));
    assert.throws(() => parameter(m, m.min + m.step * 0.5));
    assert(Math.abs(m.compute(m.other) - reference[m.no - 1]) <= 0.000050001);
    for (const v of [m.start, m.other, m.min, m.max]) parameter(m, v);
    for (let i = 0; i <= Math.round((m.max - m.min) / m.step); i++) {
      const x = Number((m.min + i * m.step).toFixed(6));
      assert(Number.isFinite(m.compute(parameter(m, x))));
      r.update(x, i * 0.03, i % 2);
      r.root.traverse((o) => assert(o.matrixWorld.elements.every(Number.isFinite)));
    }
    r.update(m.other, 0, 0);
    const changed = snapshot(r);
    assert.notEqual(changed, start);
    r.update(m.other, 0, 1);
    assert.notEqual(snapshot(r), changed);
    r.update(m.start, 0, 0);
    assert.equal(snapshot(r), start);
    r.dispose();
    assert.equal(r.root.children.length, 0);
  });
test('Principal limiting cases in the original silent exhibits', () => {
  const f = (n) => models[n - 1].compute;
  assert.equal(f(1)(1200), 240);
  assert.equal(f(34)(1200), 600);
  assert(f(16)(0.5) < 1e-12 && f(25)(25) < 1e-12);
  assert.equal(f(41)(220), 0);
  assert.equal(f(48)(50), 50);
  assert.deepEqual([1, 2, 3, 4].map(f(50)), [500, 1000, 2000, 4000]);
  assert.equal(f(55)(64), 12.5);
});
