import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { init, score, schedule, chartRows, encode, records, peak } from '../src/lib/research/common.ts';
import { researchLabs } from '../src/data/research-labs.ts';
export function check(id, lessons) {
  const lab = researchLabs.find((l) => l.id === id);
  test(id + ' entries, references and links', () => {
    assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length);
    for (const r of lab.readings) {
      assert.ok(existsSync('src/content/concepts/' + r.slug + '.md'), r.slug);
      assert.ok(
        lessons.some((l) => l.id === r.view),
        r.view,
      );
    }
  });
  for (const l of lessons) {
    test(id + ' ' + l.id + ' presets and limits are finite', () => {
      assert.ok(existsSync('src/content/concepts/' + l.ref[1] + '.md'), l.ref[1]);
      const params = [init(l), l.knobs.map((k) => k[1]), l.knobs.map((k) => k[2]), ...l.presets.map((a) => a[1])];
      for (const p of params) {
        assert.equal(p.length, l.knobs.length);
        p.forEach((v, i) => assert.ok(v >= l.knobs[i][1] && v <= l.knobs[i][2], l.id + ' ' + v));
        const v = l.view(p, 2026);
        assert.ok(v.charts.length);
        for (const c of v.charts) {
          assert.ok(c.x.length);
          assert.ok(c.lines.every((line) => line.data.length === c.x.length));
          assert.ok(c.x.every((x, i) => i === 0 || x > c.x[i - 1]));
        }
        for (const a of Object.values(v.sounds)) assert.ok(peak(a) > 0 && Number.isFinite(peak(a)));
        assert.doesNotMatch(
          encode(chartRows(l, p, 2026, v)) + v.readout + JSON.stringify(v.extra ?? []),
          /NaN|Infinity|undefined/,
        );
      }
    });
    if (l.task)
      test(id + ' ' + l.id + ' balanced trials, deterministic seeds, independent simulated results', () => {
        const t = l.task,
          p = init(l),
          s = schedule(t, p, 2, 7, true),
          a = schedule(t, p, 2, 7);
        assert.deepEqual(s, schedule(t, p, 2, 7, true));
        assert.deepEqual(s.items, a.items);
        assert.notDeepEqual(s.items, schedule(t, p, 2, 8).items);
        assert.ok(score(a).every((r) => r.proportion === null));
        assert.equal(a.rows.length, 0);
        assert.ok(score(s).every((r) => r.n === t.variants * 2 && r.proportion >= 0 && r.proportion <= 1));
        assert.doesNotMatch(encode(records(l, s)), /NaN|Infinity|undefined|participant/);
        for (const r of schedule(t, p, 1, 9).items) {
          const x = t.stimulus(p, r);
          assert.ok(peak(x) > 0 && Number.isFinite(peak(x)));
          const key = t.correct(p, r);
          assert.ok(key === null || t.labels[key]);
        }
      });
  }
}
