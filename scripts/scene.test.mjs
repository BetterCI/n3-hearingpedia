import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fs, rms, sine, wave } from '../src/lib/studio/core.ts';
import { scenes, sceneLab, defaults } from '../src/data/scene.ts';
import { design, simulate, dwell, summary, mark, csv } from '../src/lib/scene-run.ts';
import { prepareSpeech, renderScene, mix } from '../src/lib/scene-audio.ts';

const speech = prepareSpeech(wave(6, (t) => (t < 3 ? sine(400, t) : 0.3 * sine(650, t))));
const get = (id) => scenes.find((s) => s.id === id);
const close = (a, b, tol = 1e-5) => assert.ok(Math.abs(a - b) < tol, a + ' != ' + b);
const peak = (arr) => arr.reduce((p, x) => Math.max(p, Math.abs(x)), 0);

test('All eight scene modules have valid article links, distinct IDs, readings and reproducible presets', () => {
  assert.equal(new Set(scenes.map((s) => s.id)).size, 8);
  for (const { slug, view } of sceneLab.readings) {
    assert.ok(get(view));
    assert.ok(existsSync('src/content/concepts/' + slug + '.md'), slug);
  }
  for (const s of scenes) {
    assert.ok(sceneLab.readings.some((r) => r.view === s.id));
    assert.ok(s.paper[1].startsWith('https:'));
    for (const [, params] of s.comparisons) {
      assert.equal(s.knobs.length, params.length);
      s.knobs.forEach((k, i) =>
        assert.ok(k[2] <= params[i] && params[i] <= k[3] && (params[i] - k[2]) % k[4] === 0),
      );
    }
  }
});

test('All scene boundaries play finite signals with shared peak headroom and matched durations', () => {
  for (const s of scenes) {
    for (const v of [defaults(s), s.knobs.map((k) => k[2]), s.knobs.map((k) => k[3])]) {
      const stim = renderScene(s.id, v, 17, true, speech);
      for (const channel of [...stim.layers, ...mix(stim)]) {
        assert.equal(channel.length, Math.round(stim.duration * fs));
        const maximum = peak(channel) * stim.scale;
        assert.ok(maximum > 0 && maximum <= 0.20001, s.id);
      }
    }
  }
});

test('ABA groups include a silent fourth beat, octave changes double the high tone, buildup changes only length', () => {
  const a = renderScene('streaming', [12, 140, 400], 7, true);
  assert.equal(a.tones.length, 30);
  assert.deepEqual(
    a.tones.slice(0, 3).map((t) => t.hz),
    [400, 800, 400],
  );
  close(a.tones[3].start, 0.56);
  assert.equal(peak(mix(a)[0].subarray(0.42 * fs, 0.56 * fs)), 0);
  const b = renderScene('buildup', [3, 12, 140], 37, false);
  assert.deepEqual(mix(b)[0], mix(a)[0].slice(0, Math.round(1.68 * fs)));
});

test('Harmonic lead time, detuning and envelope synchrony affect separate signal dimensions', () => {
  const g = renderScene('grouping', [120, 5], 7, true);
  close(g.tones[0].start - g.tones[2].start, 0.12);
  close(g.tones[2].hz, 630);
  const a = renderScene('coherence', [0, 4, 90], 1, false);
  const b = renderScene('coherence', [180, 4, 90], 1, false);
  assert.deepEqual(a.layers[0], b.layers[0]);
  assert.notDeepEqual(a.layers[1], b.layers[1]);
  close(rms(a.layers[1]), rms(b.layers[1]), 0.003);
});

test('Continuity noise occupies only missing intervals, respects relative RMS and holds the pure tone fixed', () => {
  const stim = renderScene('continuity', [15, 140], 5, false);
  const other = renderScene('continuity', [-18, 140], 4, false);
  assert.deepEqual(stim.layers[0], other.layers[0]);
  assert.equal(stim.scale, other.scale);
  const [a, b] = stim.layers;
  const missing = 4 * 0.14;
  assert.equal(
    a.some((v, i) => v !== 0 && b[i] !== 0),
    false,
  );
  close(20 * Math.log10((rms(b) / rms(a)) * Math.sqrt((stim.duration - missing) / missing)), 15);
  assert.notDeepEqual(b, other.layers[1]);
});

test('Speech panning preserves per-source stereo power and input SNR', () => {
  for (const pan of [0, 50, 100]) {
    const s = renderScene('cocktail', [pan, 6], 3, false, speech);
    const [l, r] = mix(s, 0);
    const [il, ir] = mix(s, 1);
    close(Math.hypot(rms(l), rms(r)), 1);
    close(20 * Math.log10(Math.hypot(rms(il), rms(ir))), -6);
    if (pan === 0) {
      assert.deepEqual(l, r);
      assert.match(s.description, /居中/);
    }
    if (pan === 100) {
      assert.equal(rms(r), 0);
      assert.equal(rms(il), 0);
    }
  }
});

test('Balanced shuffled designs reproduce trials by seed. Simulated observations never alter participant data', () => {
  for (const s of scenes) {
    const v = defaults(s);
    const run = design(s, v, 2, 1971);
    const demo = simulate(s, v, 2, 1971);
    assert.deepEqual(run.trials, demo.trials);
    assert.deepEqual(demo, simulate(s, v, 2, 1971));
    assert.notDeepEqual(demo.trials, simulate(s, v, 2, 42).trials);
    assert.deepEqual(run.rows, []);
    assert.ok(summary(run).every((r) => r.rate === null));
    assert.ok(summary(demo).every((r) => r.n === 2 && r.rate >= 0 && r.rate <= 1));
    for (const row of demo.rows) {
      const stim = renderScene(s.id, row.values, row.seed, row.target, speech);
      close(stim.duration, row.seconds);
      assert.deepEqual(row.values.slice(1), v.slice(1));
    }
    const text = csv(s, demo);
    assert.equal(text.split('\r\n').length, demo.rows.length + 1);
    assert.match(text, /simulation/);
    assert.doesNotMatch(text, /participant|NaN|undefined|Infinity/);
  }
});

test('Attention balances target and foil within each level, scores hits and false alarms', () => {
  const s = get('attention');
  assert.throws(() => design(s, defaults(s), 3, 1971));
  const r = design(s, defaults(s), 4, 1971);
  for (const trial of r.trials) {
    const a = renderScene(s.id, trial.values, trial.seed, trial.target);
    const accents = a.tones.filter((t) => t.accent);
    assert.equal(accents.length, 1);
    assert.equal(accents[0].layer, Number(trial.target));
    r.rows.push({ ...trial, answer: 1, changes: [], seconds: a.duration, rt: 0.4 });
  }
  for (const group of summary(r)) {
    assert.equal(group.hits, 2);
    assert.equal(group.falseAlarms, 2);
    assert.equal(group.rate, 0.5);
  }
  assert.match(csv(s, r), /participant/);
});

test('Continuous reporting ignores repeats, excludes pre-report time and pools seconds across trials', () => {
  const changes = [];
  mark(changes, 2, 0);
  mark(changes, 3, 0);
  mark(changes, 4, 1);
  mark(changes, 4, 0);
  mark(changes, 9, 0);
  const first = { seconds: 10, changes, values: [6], rt: 2 };
  assert.deepEqual(dwell(first), { observed: 8, two: 5, switches: 2 });
  const second = { seconds: 10, changes: [{ at: 1, answer: 1 }], values: [6], rt: 1 };
  const stats = summary({ id: 'switching', trials: [first, second], rows: [first, second] })[0];
  close(stats.rate, 14 / 17);
  assert.equal(stats.switches, 2);
});
