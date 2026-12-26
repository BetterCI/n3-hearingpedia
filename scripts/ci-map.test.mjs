import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fs, signal, sine, random } from '../src/lib/studio/core.ts';
import { monitorGains } from '../src/lib/hearing-aid.ts';
import {
  baseline,
  assign,
  places,
  coverage,
  mapped,
  setLimit,
  snapshot,
  synthesize,
  size,
  binSize,
} from '../src/lib/ci-map.ts';
import { ciMap, tabs } from '../src/data/ci-map.ts';

const near = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const rng = random(17);
const input = signal(
  fs * 0.12,
  (i) => 0.1 * sine(460, i / fs) + 0.08 * sine(3150, i / fs) + 0.05 * (rng() - 0.5),
);
test('Map presets and linked readings cover every route without sharing editable electrodes', () => {
  const a = baseline(),
    b = baseline();
  assert.equal(a.sites.length, 12);
  assert.deepEqual(a, b);
  b.sites[0].on = false;
  assert.ok(a.sites[0].on);
  assert.deepEqual(new Set(tabs.map(([name]) => name)), new Set(ciMap.readings.map((r) => r.view)));
  for (const r of ciMap.readings)
    assert.ok(
      readFileSync(new URL('../src/content/concepts/' + r.slug + '.md', import.meta.url), 'utf8').includes(
        r.title,
      ),
    );
});
test('T and C never cross and linked adjustments preserve the whole dynamic range at both limits', () => {
  for (const s of baseline().sites)
    for (const key of ['t', 'c'])
      for (const lock of [true, false])
        for (const target of [-20, 0, 6, 55, 80, 100, 120]) {
          const old = { ...s };
          setLimit(s, key, target, lock);
          assert.ok(0 <= s.t && s.t < s.c && s.c <= 100);
          if (lock) assert.equal(s.c - s.t, old.c - old.t);
          else {
            const other = key === 't' ? 'c' : 't';
            assert.equal(s[other], old[other]);
          }
        }
});
test('Compression matches the article, including both endpoints, saturation and silence below the gate', () => {
  const s = baseline().sites[5];
  for (const mu of [1, 2, 20, 50]) {
    assert.equal(mapped(s, -51, mu), 0);
    near(mapped(s, -50, mu), s.t);
    near(mapped(s, -25, mu), s.t + ((s.c - s.t) * Math.log(1 + mu / 2)) / Math.log(1 + mu));
    near(mapped(s, 0, mu), s.c);
    near(mapped(s, 5, mu), s.c);
    for (let v = -60; v < 1; v++) assert.ok(mapped(s, v, mu) <= mapped(s, v + 1, mu));
  }
  assert.equal(mapped({ ...s, on: false }, 0, 20), 0);
});
test('A fixed gap leaves other bands untouched. Redistribution fills the input interval without moving carriers', () => {
  const p = baseline();
  assert.deepEqual(assign(p), places);
  for (let k = 4; k < 8; k++) p.sites[k].on = false;
  assert.deepEqual(assign(p)[8], places[8]);
  near(coverage(p).gap, places[7].hi - places[4].lo);
  p.redistribute = true;
  const ranges = assign(p).filter(Boolean);
  assert.equal(ranges.length, 8);
  near(ranges[0].lo, 200);
  near(ranges.at(-1).hi, 6000);
  near(coverage(p).gap, 0);
  ranges.slice(1).forEach((r, j) => near(r.lo, ranges[j].hi));
  assert.notDeepEqual(assign(p)[8], places[8]);
  assert.deepEqual(assign(baseline()), places);
});
test('All activation masks yield defined coverage, including an empty array', () => {
  for (let mask = 0; mask < 1 << size; mask++) {
    const p = baseline();
    p.sites.forEach((s, i) => (s.on = Boolean(mask & (1 << i))));
    for (const redistribute of [true, false]) {
      p.redistribute = redistribute;
      const r = coverage(p);
      near(r.span + r.gap, 5800);
      if (redistribute && mask) near(r.gap, 0);
      assert.equal(r.mean === null, !mask);
    }
  }
});
test('Output carrier seeds are reproducible and changes to T, C, compression or bandwidth reach synthesis', () => {
  const a = synthesize(input, baseline());
  assert.ok(a.peak > 0);
  assert.deepEqual(a, synthesize(input, baseline()));
  for (const edit of [
    (p) => (p.sites[2].t += 10),
    (p) => (p.sites[2].c -= 15),
    (p) => (p.mu = 2),
    (p) => (p.high = 4100),
  ]) {
    const b = baseline();
    edit(b);
    const r = synthesize(input, b);
    assert.ok(r.output.some((v, j) => Math.abs(v - a.output[j]) > 0.00001));
    assert.ok(r.raster.some((v, j) => v !== a.raster[j]));
    assert.ok(r.output.every(Number.isFinite));
  }
});
test('Deactivating an electrode zeros just its row unless bands are redistributed', () => {
  const p = baseline(),
    a = synthesize(input, p);
  p.sites[5].on = false;
  const b = synthesize(input, p);
  assert.equal(b.raster.length, Math.ceil(input.length / binSize) * size);
  assert.ok(b.raster.slice(5 * b.bins, 6 * b.bins).every((v) => !v));
  assert.deepEqual(a.raster.slice(6 * b.bins), b.raster.slice(6 * b.bins));
  p.redistribute = true;
  assert.notDeepEqual(synthesize(input, p).raster, b.raster);
});
test('No output for silence or all disabled, no spurious DC stimulation at T', () => {
  for (const redistribute of [true, false]) {
    const p = baseline();
    p.redistribute = redistribute;
    assert.equal(synthesize(new Float32Array(1600), p).peak, 0);
    p.sites.forEach((s) => (s.on = false));
    const r = synthesize(input, p);
    assert.equal(r.peak, 0);
    assert.equal(r.rms, 0);
    assert.ok(r.raster.every((v) => v === 0));
  }
});
test('Matched A/B gain equalizes RMS while preserving the peak limit', () => {
  const p = baseline(),
    a = synthesize(input, p);
  p.sites.slice(6).forEach((s) => (s.on = false));
  const b = synthesize(input, p);
  const player = {
    output: b.output,
    inputPeak: a.peak,
    inputRms: a.rms,
    outputPeak: b.peak,
    outputRms: b.rms,
  };
  const [x, y] = monitorGains(player, true);
  near(a.rms * x, b.rms * y);
  assert.ok(Math.max(x * a.peak, y * b.peak) <= 0.2000001);
  const [v, w] = monitorGains(player, false);
  assert.equal(v, w);
});
test('CSV includes both programs and leaves disabled frequency cells empty', () => {
  const a = baseline(),
    b = baseline();
  b.sites[0].on = false;
  const lines = snapshot(a, b, -40).split('\r\n');
  assert.equal(lines.length, 25);
  assert.match(lines[1], /^A,E1,1,/);
  assert.match(lines[13], /^B,E1,0,20,71,51,,,/);
  assert.ok(lines[13].endsWith(',0.000'));
  assert.ok(lines.every((row) => row.split(',').length === 14));
});
