import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { bilateralLab, researchLabs } from '../src/data/research-labs.ts';
import {
  lessons,
  defaults,
  channels,
  shadow,
  earSnrs,
  preview,
  choices,
  createRun,
  submit,
  simulate,
  summary,
  csv,
} from '../src/lib/bimodal-ci.ts';
import { generate, stereo, keys, relative, bins, cols, inputs } from '../src/lib/bimodal-audio.ts';
import { fs, rms, db, signal, sine } from '../src/lib/studio/core.ts';
import { checkBank, render, length } from '../src/lib/speech-in-noise-audio.ts';
import { divideSpeech } from '../src/lib/spatial-hearing.ts';
import { bandAt, angleAt } from '../src/scripts/bimodal-plots.ts';

const bytes = readFileSync('public/audio/speech-in-noise/mandarin.wav');
const bank = checkBank(
  Float32Array.from(
    new Int16Array(bytes.buffer, bytes.byteOffset + 44, (bytes.length - 44) / 2),
    (x) => x / 32768,
  ),
);
const p = defaults('compare'),
  sample = preview(4);
const plan = { settings: defaults('test'), set: 'all', rounds: 10, seed: 2026 };
const close = (a, b, e = 1e-5) => assert.ok(Math.abs(a - b) < e, a + ' vs ' + b);

test('bimodal lab is registered with linked concept views and a local analysis script', () => {
  assert.ok(researchLabs.includes(bilateralLab));
  assert.ok(existsSync('src/pages/lab/' + bilateralLab.id + '.astro'));
  assert.ok(existsSync('public/code/labs/analyse_bimodal.py'));
  assert.equal(Object.keys(lessons).length, 6);
  for (const r of bilateralLab.readings) {
    assert.ok(lessons[r.view]);
    assert.ok(existsSync('src/content/concepts/' + r.slug + '.md'));
  }
});
test('CI and hearing aid routing preserve each active ear and keep the other silent', () => {
  const scene = generate(bank, sample, p, true);
  const [ci, muteR] = stereo(scene, 'ci'),
    [muteL, ha] = stereo(scene, 'ha');
  const bi = stereo(scene, 'bimodal'),
    both = stereo(scene, 'bilateral');
  assert.equal(ci, bi[0]);
  assert.equal(ci, both[0]);
  assert.equal(ha, bi[1]);
  const rightOnly = stereo(scene, 'ciRight');
  assert.equal(rms(rightOnly[0]), 0);
  assert.equal(rightOnly[1], both[1]);
  assert.equal(rms(muteR), 0);
  assert.equal(rms(muteL), 0);
  assert.equal(ci.length, length + 192);
  assert.deepEqual(scene.tracks.inputL, scene.tracks.inputR);
  assert.notDeepEqual(ci, both[1]);
  for (const key of keys) {
    const x = scene.tracks[key];
    assert.ok(rms(x) > 0.001);
    assert.ok(x.every((v) => Math.abs(v) <= 0.200001));
    assert.equal(scene.images[key].length, bins * cols);
    assert.ok(scene.images[key].some(Boolean));
  }
});
test('changing right carrier frequency preserves left CI waveform shape and changes the right', () => {
  const a = generate(bank, sample, p, false),
    b = generate(bank, sample, { ...p, shift: 6 }, false);
  const normalize = (x) => x.map((v) => v / rmsCached.get(x));
  const rmsCached = new Map([...Object.values(a.tracks), ...Object.values(b.tracks)].map((x) => [x, rms(x)]));
  const left = normalize(a.tracks.ciL),
    left2 = normalize(b.tracks.ciL);
  assert.ok(left.every((v, i) => Math.abs(v - left2[i]) < 1e-5));
  const right = normalize(a.tracks.ciR),
    right2 = normalize(b.tracks.ciR);
  assert.ok(rms(right.map((v, i) => v - right2[i])) > 0.4);
  assert.equal(a.images, undefined);
});
test('all synthesis edges stay below Nyquist and the band hit test matches the log axis', () => {
  for (const bands of [4, 6, 8, 12, 16])
    for (const shift of [-6, 0, 6]) {
      const list = channels({ ...p, bands, shift });
      assert.equal(list[0].lo, 200);
      close(list.at(-1).hi, 5000);
      assert.ok(list.at(-1).hiR < fs / 2);
      list.forEach((b, i) => {
        close(12 * Math.log2(b.right / b.left), shift);
        assert.equal(bandAt(8 + (484 * Math.log(b.left / 120)) / Math.log(7500 / 120), 500, bands), i);
      });
    }
});
test('extra delay preserves the end of the signal and balance only attenuates the weaker ear', () => {
  const x = signal(32, (i) => Number(i === 31));
  for (const delay of [-12, -0.25, 0, 6, 12])
    for (const balance of [-12, 0, 6]) {
      const l = relative(x, 0, { ...p, delay, balance }),
        r = relative(x, 1, { ...p, delay, balance });
      assert.equal(r.findIndex(Boolean) - l.findIndex(Boolean), (delay * fs) / 1000);
      close(db(rms(r) / rms(l)), balance);
      assert.equal(Math.max(...l, ...r), 1);
    }
});
test('low-pass acoustic proxy retains low frequencies and suppresses high frequencies', () => {
  const energy = (f) =>
    rms(
      divideSpeech(
        signal(fs, (i) => sine(f, i / fs)),
        700,
      ).lo.subarray(128, fs - 128),
    );
  assert.ok(energy(200) > 0.68);
  assert.ok(energy(3000) < 0.001);
});
test('masker side reverses ear SNR, keeping the target fixed across both channels', () => {
  assert.deepEqual(shadow(0), [0, 0]);
  assert.deepEqual(earSnrs(p), [null, null]);
  assert.equal(angleAt(100, 180, 200, 242), 0);
  assert.equal(angleAt(190, 180, 200, 242), 90);
  for (const angle of [-90, -30, 0, 30, 90]) {
    const s = { ...plan.settings, angle },
      snrs = earSnrs(s);
    close(snrs[0] - snrs[1], 12 * Math.sin((angle * Math.PI) / 180));
    const target = render(bank, {
      phase: 'same',
      noise: 'steady',
      noiseSeed: sample.seed,
      target: sample.target,
      snr: s.snr,
    }).speech;
    inputs(bank, sample, s).forEach((x, i) => {
      const noise = x.map((v, j) => v - target[j]);
      close(db(rms(target.subarray(3200, -3200)) / rms(noise.subarray(3200, -3200))), snrs[i]);
    });
  }
});
test('seeded blocks present every selected condition once and do not reuse triplets', () => {
  for (const set of ['all', 'bimodal', 'bilateral']) {
    const r = createRun({ ...plan, set }),
      options = choices(set);
    assert.equal(r.trials.length, plan.rounds * options.length);
    assert.equal(new Set(r.trials.map((t) => t.target)).size, r.trials.length);
    for (let i = 1; i <= plan.rounds; i++)
      assert.deepEqual(
        r.trials
          .filter((t) => t.round === i)
          .map((t) => t.path)
          .sort(),
        options.slice().sort(),
      );
    assert.deepEqual(r.trials, simulate({ ...plan, set }).trials);
    assert.notDeepEqual(r.trials, createRun({ ...plan, set, seed: 8000 }).trials);
  }
});
test('missing references stay blank, question marks count as errors and group scores differ from word scores', () => {
  const r = createRun({ ...plan, rounds: 1 });
  assert.ok(summary(r).every((g) => g.rate === null && g.difference === null));
  assert.ok(!submit(r, '1'));
  assert.ok(!submit(r, '00x'));
  for (const t of r.trials)
    assert.ok(submit(r, t.path === 'ci' ? t.target.slice(0, 2) + '?' : t.path === 'ha' ? '???' : t.target));
  assert.ok(!submit(r, '000'));
  const [ci, ha, bi, both] = summary(r);
  close(ci.rate, 200 / 3);
  assert.equal(ci.groupRate, 0);
  assert.equal(ci.difference, null);
  close(ha.difference, -200 / 3);
  close(bi.difference, 100 / 3);
  assert.equal(both.groupRate, 100);
});
test('export is reproducible and keeps leading zeros, empty quiet SNR fields and record source', () => {
  const run = createRun({ ...plan, settings: p });
  submit(run, '00?');
  const [header, row] = csv(run)
    .split('\r\n')
    .map((s) => s.split(','));
  assert.equal(header.length, row.length);
  const values = Object.fromEntries(header.map((name, i) => [name, row[i]]));
  assert.equal(values.source, 'real');
  assert.equal(values.a1, '0');
  assert.equal(values.a3, '?');
  for (const k of ['front_snr_db', 'masker_deg', 'snr_left_db', 'snr_right_db']) assert.equal(values[k], '');
  const demo = simulate(plan);
  assert.equal(demo.source, 'demo');
  assert.deepEqual(demo, simulate(plan));
  assert.equal(csv(demo).split('\r\n').length, 41);
});
