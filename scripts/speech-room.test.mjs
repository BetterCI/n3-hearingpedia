import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { profiles } from '../src/data/casebook.ts';
import { audiogram, finding } from '../src/lib/casebook.ts';
import {
  models,
  summary,
  percent,
  wilson,
  wordList,
  track,
  estimate,
  counts,
  recognition,
  steps,
  trialsCSV,
  mixSpeech,
} from '../src/lib/speech-room.ts';

const close = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) < eps, `${a} differs from ${b}`);
const figures = JSON.parse(
  readFileSync(new URL('../public/figures/speech-audiometry/parameters.json', import.meta.url), 'utf8'),
);
test('Figure 3 uses the same 50% quiet point after translation, distinct asymptotes and two noise thresholds', () => {
  const { quiet, noise } = figures[2].parameters;
  models.demo.forEach((m, i) => {
    close(percent(m, 'quiet', 30), 50);
    close(percent(m, 'quiet', 250), 100 * quiet.caps[i]);
    close(percent(m, 'noise', noise.thresholds_dB_SNR[i]), 50);
    for (let v = -15; v <= 15; v++) {
      close(
        percent(m, 'quiet', 30 + v),
        (100 * quiet.caps[i]) / (1 + Math.exp(-quiet.b_per_dB * (v - quiet.m_dB[i]))),
      );
      close(percent(m, 'noise', v), 100 / (1 + Math.exp(-noise.b_per_dB * (v - noise.thresholds_dB_SNR[i]))));
    }
  });
});
test('Each case has two monotone curves per ear with a real 50% crossing or a limited ceiling', () => {
  assert.deepEqual(Object.keys(models).sort(), ['demo', ...profiles.map((p) => p.id)].sort());
  for (const pair of Object.values(models))
    for (const m of pair) {
      for (const env of ['quiet', 'noise']) {
        const target = env === 'quiet' ? m.quiet : m.snr;
        if (target !== null) close(percent(m, env, target), 50);
        else assert.ok(percent(m, env, 100) < 50);
        let prev = 0;
        for (let i = -16; i <= 100; i++) {
          const v = percent(m, env, i);
          assert.ok(v >= prev && v <= 100);
          prev = v;
        }
      }
    }
});
test('Restaurant case matches pure-tone, 25-word and noise reports in the casebook', () => {
  const p = profiles.find((p) => p.id === '07');
  assert.deepEqual(p.keys, ['tone', 'speech']);
  for (const side of [0, 1]) {
    for (const { air } of audiogram(p, side ? 'L' : 'R')) assert.ok(air >= 5 && air <= 15);
    const r = summary(models[p.id][side]);
    assert.equal(r.words.hits, 24);
    assert.equal(r.words.rate, 96);
    assert.equal(r.quiet, 10);
    assert.equal(r.snr, 4);
    assert.ok(r.atZero < 15);
  }
  assert.match(finding(p, 'speech', false), /24\/25，\+4 dB SNR/);
});
test('Wilson bounds match all three 80% examples in figure 4 and handle extreme scores', () => {
  for (const item of figures[3].parameters.intervals) {
    const s = wilson(item.correct, item.N);
    close(s.rate, 80);
    close(s.low, item.wilson_95_percent[0]);
    close(s.high, item.wilson_95_percent[1]);
  }
  close(wilson(0, 25).low, 0);
  close(wilson(25, 25).high, 100);
  for (const args of [
    [26, 25],
    [0, 0],
    [-1, 25],
    [0.5, 1],
  ])
    assert.throws(() => wilson(...args), RangeError);
});
test('The scoring key agrees with the actual replies for every list length and possible number correct', () => {
  for (const n of counts)
    for (let hits = 0; hits <= n; hits++) {
      const list = wordList(hits, n);
      assert.equal(new Set(list.map((t) => t.word)).size, n);
      assert.equal(list.filter((t) => t.correct).length, hits);
      for (const t of list) {
        assert.ok(t.word && t.reply);
        assert.equal(t.correct, t.word === t.reply);
      }
    }
  assert.equal(recognition(models.demo[0], 30, 50).hits, 25);
});
test('SRT figure 3 sequence averages the last 20 presented levels, not the next levels', () => {
  const trials = track('demo', 0, 'noise');
  assert.deepEqual(
    trials.map((t) => t.level),
    [0, -2, -4, -6, -4, -6, -4, -6, -8, -6, -4, -6, -4, -6, -4, -6, -4, -2, -4, -2, -4, -6, -4, -2],
  );
  assert.equal(estimate(trials, -3), -4.6);
  assert.equal(estimate(trials.slice(0, -1), -3), null);
  assert.equal(
    estimate(
      trials.map((t) => ({ ...t, correct: true })),
      -3,
    ),
    null,
  );
  assert.equal(
    estimate(
      trials.map((t, i) => ({ ...t, clipped: i === 6 })),
      -3,
    ),
    null,
  );
});
test('All 32 tracks are reproducible, have bounded steps and distinguish absence of a threshold', () => {
  for (const [id, pair] of Object.entries(models))
    pair.forEach((m, i) => {
      for (const env of ['quiet', 'noise']) {
        const quiet = env === 'quiet',
          trials = track(id, i, env),
          step = quiet ? 5 : 2;
        assert.deepEqual(trials, track(id, i, env));
        assert.equal(trials.length, steps);
        assert.equal(trials[0].level, quiet ? 50 : 0);
        trials.forEach((t, j) => {
          if (j) assert.equal(t.level, trials[j - 1].next);
          assert.equal(
            t.next,
            Math.max(quiet ? 0 : -16, Math.min(quiet ? 100 : 16, t.level + (t.correct ? -step : step))),
          );
          assert.equal(t.correct, t.word === t.reply);
        });
        const target = quiet ? m.quiet : m.snr;
        assert.equal(estimate(trials, target) === null, id === '05' && i === 1);
      }
    });
});
test('CSV exports only presented trials with their condition, units and warmup flags', () => {
  const rows = trialsCSV(track('07', 1, 'noise').slice(0, 5), '07', 1, 'noise').split('\r\n');
  assert.equal(rows.length, 6);
  assert.match(rows[1], /^07,左耳,noise,dB SNR,1,0,/);
  assert.ok(rows[4].endsWith(',0'));
  assert.ok(rows[5].endsWith(',1'));
});
test('Digital mixing holds the requested RMS ratio without exceeding the common peak bound', () => {
  const speech = Float32Array.from({ length: 8000 }, (_, i) => Math.sin(i / 5) * 0.4);
  for (const snr of [-12, 0, 12]) {
    const { output, gain } = mixSpeech(speech, snr);
    const a = speech.reduce((sum, x) => sum + (x * gain) ** 2, 0);
    const b = output.reduce((sum, x, i) => sum + (x - speech[i] * gain) ** 2, 0);
    close(10 * Math.log10(a / b), snr, 0.0001);
    close(Math.max(...output.map(Math.abs)), 0.15, 0.00001);
  }
  assert.deepEqual(mixSpeech(new Float32Array(6), 0).output, new Float32Array(6));
});
