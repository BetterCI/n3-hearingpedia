import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readdirSync } from 'node:fs';
import { studies, groups } from '../src/data/studies.ts';
import { labs } from '../src/data/labs.ts';
import { defaults, fs, initial, rms, signal } from '../src/lib/studio/core.ts';
import { mask, fft } from '../src/lib/studio/dsp.ts';
import { models } from '../src/lib/studio/index.ts';
import { tasks, stimulus, signalDetection, nextLevel, fit } from '../src/lib/studio/trials.ts';

const speech = readFileSync(
  new URL('../public/audio/cochlear-implant-sound-perception/reference.wav', import.meta.url),
);
const start = speech.indexOf('data') + 8;
const recording = signal(6 * fs, (i) => speech.readInt16LE(start + i * 2) / 32768);
function stateFor(id) {
  const s = initial(id);
  s.a = recording.slice(0, 3 * fs);
  s.b = recording.slice(3 * fs);
  return s;
}

test('Every study has exactly one implementation, group and published reading', () => {
  const ids = [...studies.map((s) => s.id), ...labs.map((s) => s.slug), 'spectrogram', 'basilar-membrane'];
  assert.equal(ids.length, new Set(ids).size);
  assert.deepEqual(
    studies.map((s) => s.id).sort(),
    [...Object.keys(models), ...Object.keys(tasks), 'virtual-psychoacoustics', 'mcgurk'].sort(),
  );
  const dir = new URL('../src/content/concepts/', import.meta.url);
  const slugs = new Set(
    readdirSync(dir)
      .filter((f) => f.endsWith('.md'))
      .map((f) => readFileSync(new URL(f, dir), 'utf8').match(/^slug:\s*['"]?([^'"\s]+)/m)?.[1]),
  );
  for (const s of studies) {
    assert.ok(groups.some((g) => s.group === g.id));
    assert.ok(slugs.has(s.concept) && s.question && s.guide, s.id + ' -> ' + s.concept);
  }
});

for (const [id, model] of Object.entries(models)) {
  test(id + ' has valid plots and tracks at defaults and both parameter limits', () => {
    const vals = [
      defaults(model),
      ...[1, 2].map((j) => model.knobs.map((k) => (k.length === 3 ? (j === 1 ? 0 : k[1].length - 1) : k[j]))),
    ];
    for (const [i, params] of vals.entries()) {
      const s = stateFor(id);
      const result = model.run(params, s);
      assert.ok(result.note && !/NaN|Infinity|undefined/.test(result.note), result.note);
      assert.ok(result.plots.length > 0);
      for (const p of result.plots) {
        const rows = p.raster || Object.values(p.series);
        // F2 runs right to left in a conventional vowel chart.
        assert.ok(p.title && Number.isFinite(p.hi - p.lo) && p.hi !== p.lo && rows.length > 0, p.title);
        rows.forEach((v, j) => {
          assert.ok(v.length && v.every(Number.isFinite), p.title + ' #' + i);
          if (p.positions?.[j]?.length) {
            assert.ok(p.positions[j].every(Number.isFinite));
            assert.equal(p.positions[j].length, v.length);
          }
        });
      }
      for (const track of Object.values(result.audio || {})) {
        assert.ok(track.length > 0);
        for (const channel of track) {
          assert.ok(
            channel.length === track[0].length && channel.length > 0 && channel.every(Number.isFinite),
          );
        }
      }
      if (i === 0 && studies.find((s) => s.id === id).kind === '试听') assert.ok(result.audio);
    }
  });
}

test('Unity mask preserves non-aligned frame edges. Zero mask removes the whole input', () => {
  const x = recording.slice(533, 49273);
  const { y } = mask(x, undefined, () => 1);
  assert.ok(rms(y.map((v, i) => v - x[i])) < 1e-7);
  assert.equal(rms(mask(x, undefined, () => 0).y), 0);
  const re = Float64Array.from(x.slice(0, 512)),
    im = new Float64Array(512);
  fft(re, im);
  fft(re, im, true);
  assert.ok(re.every((v, i) => Math.abs(v - x[i]) < 1e-9));
});

test('A fixed seed replays the same trial. Level changes follow two-down one-up', () => {
  const opts = {
    count: 10,
    hz: 1000,
    difficulty: 25,
    offset: 30,
    reference: 500,
    choices: 3,
    task: 'frequency-jnd',
  };
  for (const task of Object.keys(tasks)) {
    const v = ['detection', 'masking-time'].includes(task) ? -20 : task === 'loudness-match' ? 0 : 25;
    const a = stimulus({ ...opts, task }, v, 402);
    assert.deepEqual(a, stimulus({ ...opts, task }, v, 402));
    assert.ok(a.out.every(Number.isFinite) && rms(a.out) > 0);
    assert.ok(task === 'loudness-match' ? a.target === 0 : a.target >= 1 && a.target <= 3);
  }
  const trial = { correct: 1, value: 24 };
  assert.equal(nextLevel(opts, [trial]), 24);
  assert.equal(nextLevel(opts, [trial, trial]), 16);
  assert.equal(nextLevel(opts, [trial, { correct: 0, value: 16 }]), 24);
});

test('Signal detection remains finite at perfect performance. Fit excludes identical outcomes', () => {
  const rows = [0, 1, 0, 1, 0, 1].map((target) => ({ target, response: target }));
  assert.equal(signalDetection(rows).falseAlarm, 0);
  assert.ok(Number.isFinite(signalDetection(rows).dprime) && signalDetection(rows).dprime > 0);
  const same = [2, 4, 8, 16, 32].map((value) => ({ value, correct: 1 }));
  assert.equal(fit(same, 2).enough, false);
  const f = fit([...same, { value: 2, correct: 0 }, { value: 4, correct: 0 }], 2);
  assert.ok(f.enough && f.predict(2) < f.predict(32));
});

test('Keeping all electrodes reproduces the unselected baseline', () => {
  const r = models['virtual-ci'].run([8, 8, 160, 0.8, 20, 0], stateFor('virtual-ci'));
  assert.deepEqual(r.plots[1].raster, r.plots[2].raster);
  assert.deepEqual(r.plots[3].series.压缩后, r.plots[3].series.选中后);
});

test('CI view averages the eight individual selected cycles within a 10 ms frame', () => {
  const s = stateFor('virtual-ci');
  const rows = Array.from({ length: 8 }, (_, i) =>
    models['virtual-ci'].run([8, 3, 160, 0.8, 20, 0, 801 + i], s),
  );
  const samples = rows.map((r) => r.plots[3].series.选中后);
  for (const row of samples) assert.ok(row.filter((v) => v > 0).length <= 3);
  rows[0].plots[2].raster.forEach((r, i) =>
    assert.equal(
      r[100],
      samples.reduce((sum, v) => sum + v[i] / 8, 0),
    ),
  );
});
