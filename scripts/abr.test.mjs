import test from 'node:test';
import assert from 'node:assert/strict';
import {
  times,
  example,
  metrics,
  arrivals,
  split,
  polarity,
  response,
  noiseLimit,
  defaultRun,
  levels,
  averages,
  judge,
  bracket,
  latest,
  attemptsCSV,
} from '../src/lib/abr.ts';
import { encodeOAE, decodeOAE, measure } from '../src/lib/oae.ts';

const close = (v, expected, eps = 1e-9) => assert.ok(Math.abs(v - expected) < eps, v + ' vs ' + expected);
const withLevel = (level, changes = {}) => ({ ...defaultRun, level, ...changes });
test('peaks match the entry and the picked V peak-to-trough difference is measured on the trace', () => {
  const { values, reference } = example(0);
  assert.deepEqual(
    reference.map((i) => times[i]),
    [1.7, 3.8, 5.5, 6.5],
  );
  reference.forEach((i, k) => {
    const sign = k === 3 ? -1 : 1;
    assert.ok(values[i] * sign > values[i - 1] * sign && values[i] * sign > values[i + 1] * sign);
  });
  const m = metrics(values, reference);
  close(m.iIII, 2.1);
  close(m.iiiV, 1.7);
  close(m.iV, 3.8);
  close(m.amplitude, values[110] - values[130]);
});
test('common delay preserves all interpeak intervals while a missing peak withholds dependent measurements', () => {
  const a = example(0),
    b = example(1),
    c = example(2);
  const left = metrics(a.values, a.reference),
    right = metrics(b.values, b.reference);
  a.reference.forEach((i, k) => close(times[b.reference[k]] - times[i], 0.8));
  Object.keys(left).forEach((k) => close(left[k], right[k]));
  const missing = metrics(c.values, c.reference);
  assert.equal(missing.iV, null);
  assert.equal(missing.iIII, null);
  close(missing.iiiV, 1.7);
  assert.equal(metrics(a.values, [34, 76, 110, 76]).amplitude, null);
  assert.equal(metrics(a.values, [110, null, 34, null]).iV, null);
});
test('chirp compensation aligns five arrivals at 100% and reverses order above it', () => {
  assert.deepEqual(
    arrivals(0).map((r) => r.arrival),
    [4.5, 3.3, 2.3, 1.5, 1],
  );
  for (const r of arrivals(100)) {
    close(r.arrival, 4.5);
    close(r.input + r.delay, 4.5);
  }
  assert.ok(arrivals(150)[4].arrival > arrivals(150)[0].arrival);
});
test('right click amplitude weights match the four presets in figure 4', () => {
  assert.deepEqual(
    [60, 40, 30, 20].map((level) => response(withLevel(level)).gain),
    [1, 0.7, 0.4, 0],
  );
  assert.equal(response(withLevel(20)).expected, '未检出');
  assert.equal(response(withLevel(30)).expected, '可重复响应');
  assert.deepEqual(response(defaultRun), response(defaultRun));
});
test('two recordings use the half difference and RMS, with ideal 1 / sqrt(N) scaling', () => {
  const pair = split([1, 3], [3, 1]);
  assert.deepEqual(pair.mean, [2, 2]);
  assert.deepEqual(pair.difference, [-1, 1]);
  assert.equal(pair.residual, 1);
  const rows = averages.map((count) => response(withLevel(20, { count })));
  rows.forEach((r, i) => {
    if (i) close(r.residual * 2, rows[i - 1].residual);
    const aRMS = Math.sqrt(r.a.reduce((s, v) => s + v * v, 0) / times.length);
    close(aRMS, 0.7 / Math.sqrt(averages[i]));
  });
});
test('quality is checked before either presence or absence for both ears and all stimuli', () => {
  for (const ear of [0, 1])
    for (const stimulus of [0, 1, 2])
      for (const level of levels)
        for (const count of averages) {
          const r = response({ ear, stimulus, level, count });
          assert.equal(r.expected === '不确定', r.residual > noiseLimit);
          assert.equal(r.expected === '不确定', count < 256);
          assert.ok(r.a.every(Number.isFinite) && r.b.every(Number.isFinite));
        }
});
test('a verified adjacent pair is required and replaced by the last judgement at that level', () => {
  const history = [judge(withLevel(30), '可重复响应')];
  assert.equal(bracket(history, defaultRun), null);
  history.push(judge(withLevel(10), '未检出'));
  assert.equal(bracket(history, defaultRun), null);
  history.push(judge(withLevel(20), '未检出'));
  assert.deepEqual(bracket(history, defaultRun), { low: 20, high: 30 });
  history.push(judge(withLevel(20, { count: 16 }), '不确定'));
  assert.equal(bracket(history, defaultRun), null);
  history.push(judge(withLevel(20), '可重复响应'));
  assert.equal(bracket(history, defaultRun), null);
  history.push(judge(withLevel(20), '未检出'));
  assert.deepEqual(bracket(history, defaultRun), { low: 20, high: 30 });
  assert.equal(latest(history, defaultRun)[4], history.at(-1));
});
test('six stimulus and ear combinations keep independent response intervals', () => {
  const history = [];
  for (const ear of [0, 1])
    for (const stimulus of [0, 1, 2]) {
      const r = { ...defaultRun, ear, stimulus };
      assert.equal(bracket(history, r), null);
      for (const level of levels) {
        const p = { ...r, level };
        history.push(judge(p, response(p).expected));
      }
      const high = [
        [30, 50],
        [40, 60],
        [30, 40],
      ][stimulus][ear];
      assert.deepEqual(bracket(history, r), { low: high - 10, high });
    }
});
test('blocking the acoustic path removes simulated neural and reversing acoustic components but keeps electrical artifact', () => {
  const settings = { blocked: true, cm: true, artifact: false, count: 1024 };
  const onlyNoise = polarity(settings);
  assert.deepEqual(onlyNoise, polarity({ ...settings, cm: false }));
  const electric = polarity({ ...settings, artifact: true }),
    open = polarity({ ...settings, blocked: false, artifact: true });
  close(electric.difference[11] - onlyNoise.difference[11], 0.42);
  times.forEach((_, i) => close(electric.mean[i], onlyNoise.mean[i]));
  assert.ok(open.mean[110] - electric.mean[110] > 0.4);
  assert.ok(Math.max(...open.difference.map((v, i) => Math.abs(v - electric.difference[i]))) > 0.2);
});
test('CSV retains each choice, ear, level and reference separately', () => {
  const lines = attemptsCSV([judge(defaultRun, '未检出'), judge(withLevel(20, { ear: 1 }), '未检出')]).split(
    '\r\n',
  );
  assert.equal(lines.length, 3);
  assert.ok(lines[1].startsWith('1,R,短声,60,256,') && lines[1].endsWith('未检出,可重复响应,0'));
  assert.ok(lines[2].startsWith('2,L,短声,20,256,') && lines[2].endsWith('未检出,未检出,1'));
});
test('OAE simulator link reproduces only supported settings and rejects invalid values', () => {
  for (const method of ['dp', 'te']) {
    const setup = { example: 1, method, ear: 1, noise: -2, stable: false, count: 256 };
    assert.deepEqual(decodeOAE(encodeOAE(setup)), measure(setup));
  }
  for (const raw of [
    null,
    '',
    '2,xx,0,1,1,64',
    '2,dp,0,1,1,33',
    '2,dp,2,1,1,64',
    '3,te,0,1,1,64',
    '0,te,0,1,19,64',
    '0,te,0,1.0,1,64',
    '0,te,1,2,1,64',
    '0,te,0,1,,64',
  ])
    assert.equal(decodeOAE(raw), undefined);
});
