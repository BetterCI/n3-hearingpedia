import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync as read, existsSync } from 'node:fs';
import { collection, speechIDs, tour } from '../src/museum/catalog.ts';
import { guide } from '../src/museum/guide.ts';
import sources from '../src/museum/sources.json' with { type: 'json' };
import {
  render,
  phaseNoise,
  fs,
  route,
  check,
  frames,
  phaseTurn,
  note,
  scaleNote,
} from '../src/museum/sound.ts';
import { rms, corr, db, tau } from '../src/lib/studio/core.ts';
import { fft } from '../src/lib/studio/dsp.ts';

const pair = (id, p = collection.find((x) => x.id === id).range[3], m = 0, en = false) => {
  const file = id === 'mcgurk' ? 'syllable' : en ? 'en' : 'zh';
  const d = read('public/museum/' + file + '.wav'),
    k = d.indexOf('data');
  assert.equal(d.readUInt32LE(24), fs);
  const clip = Float32Array.from(
    { length: d.readUInt32LE(k + 4) / 2 },
    (_, j) => d.readInt16LE(k + 8 + j * 2) / 32768,
  );
  return render(id, p, m, {
    clip,
    en,
    tracks: file === 'syllable' ? null : JSON.parse(read('public/museum/' + file + '.json')),
  });
};
const segment = (a, s, d) => a.subarray(frames(s), frames(s + d));
const energy = (a, f, start = 0, d = a.length / fs - start) => {
  const x = segment(a, start, d);
  let re = 0,
    im = 0;
  for (let i = 0; i < x.length; i++) {
    re += x[i] * Math.cos((tau * f * i) / fs);
    im += x[i] * Math.sin((tau * f * i) / fs);
  }
  return (Math.hypot(re, im) * 2) / x.length;
};
const peak = (a) => a.reduce((acc, v) => Math.max(acc, Math.abs(v)), 0);
const near = (a, b, eps = 1e-5) => assert.ok(Math.abs(a - b) < eps, a + ' vs ' + b);
const at = (a, s, d) => rms(segment(a, s, d));
test('six complete halls and a five minute tour', () => {
  assert.ok(collection.length >= 23);
  assert.equal(new Set(collection.map((e) => e.id)).size, collection.length);
  assert.equal(new Set(collection.map((e) => e.h)).size, 6);
  assert.equal(
    tour.reduce((n, id) => n + collection.find((e) => e.id === id).seconds, 0),
    300,
  );
});
for (const e of collection)
  test('stereo levels, ends, contrasts, sources · ' + e.id, () => {
    assert.ok(guide[e.id].formula && e.refs.every((r) => sources[r]?.doi || sources[r]?.url));
    assert.ok(existsSync('public/museum/' + e.id + '.webp'));
    for (const en of speechIDs.includes(e.id) ? [false, true] : [false]) {
      const [min, max, , p] = e.range;
      for (const [value, m] of e.conditions.flatMap((_, m) =>
        [...new Set([min, p, max])].map((v) => [v, m]),
      )) {
        const [l, r] = pair(e.id, value, m, en);
        assert.equal(l.length, r.length);
        assert.ok(l.length > 0 && l.length <= fs * 35);
        const mute = (e.id === 'bounce' && m === 1) || (e.id === 'mcgurk' && m === 3);
        for (const a of [l, r]) {
          const pk = peak(a);
          assert.ok(pk <= 0.761 && Number.isFinite(pk));
          assert.ok(mute ? pk === 0 : pk > 0.01);
          assert.equal(Math.abs(a[0]) + Math.abs(a.at(-1)), 0);
        }
        if (value === p && !m && !en)
          console.log(
            e.id,
            's',
            l.length / fs,
            'peak dBFS',
            db(Math.max(peak(l), peak(r))).toFixed(2),
            'RMS dBFS',
            db(rms(l)).toFixed(2),
            db(rms(r)).toFixed(2),
            'r(0)',
            corr(l, r).toFixed(5),
          );
      }
    }
  });
test('cycle, glide and complementary pitch classes', () => {
  const a = pair('shepard')[0];
  near(corr(a.slice(0, a.length / 2), a.slice(a.length / 2)), 1);
  assert.ok(energy(a, note(0) * 2, 0.02, 0.2) > 0.09);
  const g = pair('risset', 3)[0];
  for (const t of [0.5, 3.5, 6.5]) assert.ok(energy(g, 640 * 2 ** ((t % 3) / 3), t - 0.025, 0.05) > 0.06);
  for (const k of [0, 6]) {
    const x = pair('tritone', k)[0];
    assert.ok(energy(x, note(k) * 2, 0.19, 0.5) > 0.09);
    assert.ok(energy(x, note((k + 6) % 12) * 2, 1.1, 0.5) > 0.09);
  }
});
test('interruption, frication cuts, absent fundamental and ABA timing', () => {
  for (const [id, t, en] of [
    ['continuity', 0.45, false],
    ['restoration', 0.56, false],
    ['restoration', 1.3, true],
  ]) {
    const x = [0, 1, 2, 3].map((m) => pair(id, undefined, m, en)[0]);
    assert.equal(at(x[1], t - 0.04, 0.08), 0);
    assert.ok(at(x[0], t - 0.04, 0.08) > 0.02 && at(x[3], t - 0.04, 0.08) > 0.005);
    const recovered = x[2].map((v, i) => v - x[0][i]);
    assert.ok(corr(segment(recovered, t - 0.05, 0.1), segment(x[3], t - 0.05, 0.1)) > 0.98);
  }
  const a = pair('residue')[0];
  assert.ok(energy(a, 180, 1, 0.5) < 1e-5 && energy(a, 360, 1, 0.5) > 0.05);
  const x = pair('stream')[0];
  assert.ok(energy(x, 400 * 2 ** (7 / 12), 0.11, 0.07) > 0.12);
  assert.equal(at(x, 0.32, 0.09), 0);
});
test('routing, alternating octaves, scale, phase, binaural beats, N0Sπ', () => {
  for (const side of ['left', 'right']) {
    const muted = +(side === 'left');
    assert.equal(peak(check(side)[muted]), 0);
    assert.equal(peak(route(pair('octave'), side)[muted]), 0);
  }
  const [l, r] = pair('octave');
  assert.equal(route([l, r], 'swap')[0], r);
  const scale = pair('scale');
  for (let j = 0; j < 16; j++)
    for (let k = 0; k < 2; k++) {
      assert.ok(energy([l, r][k], (j + k) % 2 ? 800 : 400, j * 0.25 + 0.02, 0.2) > 0.15);
      assert.ok(energy(scale[k], note(scaleNote(j, k, 0)), j * 0.24 + 0.02, 0.2) > 0.15);
    }
  const [a, b] = phaseNoise(500, false).map((x) => {
    const re = Float64Array.from(x),
      im = new Float64Array(re.length);
    fft(re, im);
    return { re, im };
  });
  for (let i = 200; i < 6000; i++) {
    near(Math.hypot(a.re[i], a.im[i]), Math.hypot(b.re[i], b.im[i]), 0.0001);
    const diff =
      Math.atan2(b.im[i], b.re[i]) - Math.atan2(a.im[i], a.re[i]) - phaseTurn((i * fs) / 32768, 500);
    near(Math.cos(diff), 1);
  }
  const beats = pair('beats');
  for (let k = 0; k < 2; k++) {
    assert.ok(energy(beats[k], 317.5 + k * 5, 0.5, 2) > 0.15);
    assert.ok(energy(beats[k], 322.5 - k * 5, 0.5, 2) < 0.0001);
  }
  const [x, y] = pair('bmld');
  const target = x.map((v, i) => (v - y[i]) / 2);
  near(
    db(
      at(target, 0.85, 0.25) /
        at(
          x.map((v, i) => (v + y[i]) / 2),
          0.85,
          0.25,
        ),
    ),
    -22,
    0.4,
  );
  assert.ok(energy(target, 500, 0.85, 0.25) > 0.009);
});
test('AV inputs and click timing', () => {
  assert.deepEqual(pair('mcgurk')[0], pair('mcgurk', 0, 1)[0]);
  assert.equal(pair('mcgurk')[0].length, fs * 4.8);
  for (const k of [0, 1]) assert.ok(existsSync('public/museum/lips' + k + '.webp'));
  const [x, y] = pair('vent');
  assert.deepEqual(x, y);
  for (const t of [0.5, 1.5, 2.5]) assert.ok(at(x, t - 0.01, 0.02) > 0.06);
  for (const p of [-500, 0, 500]) {
    const a = pair('bounce', p)[0],
      t = 1.6 + p / 1000;
    assert.ok(at(a, t - 0.01, 0.02) > 0.05);
    assert.equal(at(a, 0, t - 0.018), 0);
  }
});
test('speech copies, channels and sine tracks', () => {
  for (const en of [false, true]) {
    const [l, r] = pair('phantom', 8, 0, en),
      slot = en ? 0.6 : 0.32;
    near(corr(segment(l, 0.1, slot), segment(r, 0.1 + slot, slot)), 1);
    for (const id of ['verbal', 'song']) {
      const x = pair(id, 8, 0, en)[0],
        dt = (x.length / fs - 0.2) / 8;
      near(corr(segment(x, 0.1, dt), segment(x, 0.1 + dt, dt)), 1);
    }
    const a = pair('sine', 3, 0, en)[0],
      b = pair('sine', 1, 0, en)[0];
    assert.ok(Math.abs(corr(a, b)) < 0.99 && rms(a) > 0.04);
  }
});
test('echo correlation, level difference, saltation endpoints and centred probe', () => {
  for (const lag of [0, 1, 5, 40, 80]) {
    const [l, r] = pair('precedence', lag);
    near(corr(l.subarray(0, fs * 3), r.subarray(16 * lag, fs * 3 + 16 * lag)), 1);
  }
  for (const p of [-18, 0, 18]) {
    const [l, r] = pair('pan', p);
    near(db(rms(r) / rms(l)), p);
  }
  const [x, y] = pair('salt');
  for (let j = 0; j < 6; j++)
    near(db(at(x, 0.2 + 0.06 * j, 0.006) / at(y, 0.2 + 0.06 * j, 0.006)), j < 3 ? 9 : -9);
  const [l, r] = pair('motion', 6);
  assert.ok(at(l, 0.1, 0.1) > at(r, 0.1, 0.1) && at(l, 0.8, 0.1) < at(r, 0.8, 0.1));
  assert.deepEqual(l.slice(fs * 6), r.slice(fs * 6));
});
