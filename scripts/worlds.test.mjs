import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fs, rms, db, sine, signal, random } from '../src/lib/studio/core.ts';
import { frame } from '../src/lib/studio/dsp.ts';
import { steadyGain, processAudio, program, stimulus } from '../src/lib/hearing-aid.ts';
import { worlds, scenes, models, routes, species } from '../src/worlds/catalog.ts';
import { defaults, pack, unpack, activate, forSlot } from '../src/worlds/settings.ts';
import { path, direct, room, stems, nature } from '../src/worlds/scene.ts';
import { implant, compare, render, translated, mapping, impair, distribution } from '../src/worlds/models.ts';
import { pcm } from '../src/museum/media.ts';
import { wav } from '../src/worlds/player.ts';
const speech = (lang) =>
  ['sine', 'song', 'restoration'].map((id) =>
    pcm(Uint8Array.from(readFileSync('public/museum/listening/' + id + '-' + lang + '.wav')).buffer),
  );
const media = { voices: speech('zh') },
  p = defaults('restaurant', 'noise');
const tone = (f, n = fs) => signal(n, (i) => sine(f, i / fs) * 0.07);
const peakAt = (x) => x.indexOf(x.reduce((a, b) => (Math.abs(a) > Math.abs(b) ? a : b)));
const rmsError = (a, b) => rms(a.map((v, i) => v - b[i])) / rms(a);
const peakHz = (x) => (peakAt(frame(x, 100, 4096).mag.slice(0, 2048)) * fs) / 4096;
test('coverage, share validation and source metadata', () => {
  assert.equal(new Set(routes.map((r) => r.path)).size, routes.length);
  assert.equal(worlds.length, 8);
  assert.equal(scenes.length, 12);
  assert.equal(species.length, 12);
  for (const s of scenes) {
    assert.ok(readFileSync('public/worlds/' + s.id + '.webp').length > 8000);
    assert.equal(s.xy.length, s.tracks.length);
    const cfg = defaults(s.id, 'noise');
    assert.deepEqual(unpack(pack(cfg)), cfg);
    for (const x of stems(cfg, media)) assert.ok(Number.isFinite(rms(x)) && rms(x) > 0.01);
  }
  assert.throws(() => unpack('{"scene":"forest","slots":["__proto__","raw"]}'));
  assert.equal(unpack('{"scene":"forest","slots":["noise","raw"],"peaks":9000,"channels":3}').peaks, 3);
  assert.equal(distribution({ ...p, age: 17 }), undefined);
  assert.deepEqual(
    distribution({ ...p, age: 22, sex: 0 }).map((row) => row[4]),
    [-0.8, 4.2, 9.9],
  );
});
test('sine, sweep, white noise and impulse reconstruction, hearing loss slope', () => {
  const rng = random(10),
    flat = { ...p, left: Array(6).fill(0), recruit: false, smear: 0 };
  const sweep = stimulus('sweep');
  for (const x of [tone(440), sweep, signal(fs, () => rng() - 0.5), signal(fs, (i) => (i === 921 ? 1 : 0))]) {
    assert.ok(rmsError(x, impair(x, flat, 0)) < 1e-6);
  }
  const losses = [250, 1000, 4000].map((f) =>
    db(rms(impair(tone(f), { ...p, recruit: false, smear: 0 }, 0)) / rms(tone(f))),
  );
  console.log('dB @ 250/1000/4000 Hz', losses);
  assert.ok(losses[2] < losses[0] - 25);
  const y = processAudio(sweep, program(1)).output;
  assert.ok(rmsError(sweep, y) < 1e-6);
  const g = program().bands[2];
  assert.equal(steadyGain(-22, g, true), g.boost - 10);
  assert.equal(steadyGain(-50, g, true), g.boost);
});
test('fractional ITD, shadow and comb RT60', () => {
  const plan = defaults('forest', 'mono');
  plan.tracks[0].az = 90;
  const impulse = signal(fs, (i) => (i === 0 ? 1 : 0));
  const [l, r] = [0, 1].map((i) => direct(impulse, plan, 0, 'raw', i));
  const lag = peakAt(l) - peakAt(r),
    expected = path(plan, 0, 'raw').itd * fs;
  console.log('Impulse lag samples', lag, expected);
  assert.ok(Math.abs(lag - expected) < 1.2);
  const phase = (x) =>
    Math.atan2(
      x.reduce((v, a, j) => v + a * Math.cos((2 * Math.PI * 300 * j) / fs), 0),
      x.reduce((v, a, j) => v + a * Math.sin((2 * Math.PI * 300 * j) / fs), 0),
    );
  const phaseLag = [0, 1].map((i) => phase(direct(tone(300), plan, 0, 'raw', i).slice(8000)));
  assert.ok(Math.abs(phaseLag[1] - phaseLag[0] - (2 * Math.PI * 300 * expected) / fs) < 0.24);
  const levels = [250, 4500].map((f) =>
    db(rms(direct(tone(f), plan, 0, 'raw', 0)) / rms(direct(tone(f), plan, 0, 'raw', 1))),
  );
  assert.ok(levels[1] < levels[0] - 4);
  plan.room = 5;
  plan.decay = 0.5;
  const ir = room(impulse, plan, 0),
    lag1 = Math.round(((5 * fs) / 343) * 1.41);
  assert.ok(Math.abs(db(ir[2 * lag1] / ir[lag1]) + (60 * lag1) / (fs * 0.5)) < 0.01);
  assert.deepEqual(room(impulse, { ...plan, decay: 0 }, 1), impulse);
});
test('AM envelope, selection, carrier limits and sonification', () => {
  const am = signal(fs, (i) => 0.08 * (1 + 0.8 * sine(6, i / fs)) * sine(1000, i / fs));
  const cfg = { ...p, peaks: 3, dead: 3 };
  const tr = implant(am, cfg, 'get');
  assert.ok(!tr.events[2].some(Boolean));
  assert.ok(rms(tr.y) > 0.001);
  for (let k = 0; k < 500; k++) assert.ok(tr.events.filter((a) => a[k] > 0).length <= 3);
  const env = tr.envelopes.map((a) => rms(a));
  const e = tr.envelopes[env.indexOf(Math.max(...env))];
  assert.ok(e[21] > e[62] * 2);
  for (let i = 0; i < 8; i++) {
    const q = { ...p, phenomenon: i };
    const m = mapping(q, 'sonify');
    assert.ok(m.frequency >= 100 && m.frequency < 5000);
    assert.ok(translated(fs, q, 'sonify').every(Number.isFinite));
  }
  const probe = translated(fs, p, 'elephant');
  assert.ok(Math.abs(peakHz(probe) - 260) < 6);
});
test('both speech banks, all models, output stability, RMS match, WAV', () => {
  const x = stems(p, media);
  const levels = [];
  for (const id of Object.keys(models)) {
    const a = render(x, p, id);
    assert.ok(Number.isFinite(a.energy) && a.energy > 0, id);
    assert.ok(a.ears.every((c) => c.length === fs * 6 && c.every(Number.isFinite)));
    levels.push([id, db(a.energy).toFixed(1)]);
  }
  console.log('dBFS pre-monitor', JSON.stringify(levels));
  const results = compare(
    { ...p, match: true, slots: ['raw', 'loss', 'wdrc', 'noise'] },
    { voices: speech('en') },
  );
  for (const r of results) {
    assert.ok(r.peak * r.scale <= 0.280001);
    assert.ok(Math.abs(r.energy * r.scale - results[0].energy * results[0].scale) < 0.000001);
    assert.equal(wav(r, 0.24).size, 44 + fs * 6 * 4);
  }
  assert.deepEqual(nature('bird'), nature('bird'));
  const muted = compare(
    { ...p, tracks: p.tracks.map((t) => ({ ...t, mute: true })), slots: ['raw', 'bat', 'noise', 'sonify'] },
    media,
  );
  for (const r of muted) assert.equal(r.energy, 0);
});

test('duplicate models retain different parameters after sharing, geometry stays common', () => {
  const q = defaults('class', 'get');
  q.slots.push('get');
  activate(q, 2);
  q.channels = 13;
  q.left[0] = 55;
  q.head = 75;
  activate(q, 1);
  assert.equal(q.channels, 8);
  assert.equal(q.left[0], 5);
  const restored = unpack(pack(q));
  assert.equal(forSlot(restored, 2).channels, 13);
  assert.equal(forSlot(restored, 2).left[0], 55);
  assert.equal(forSlot(restored, 1).head, 75);
  activate(restored, 2);
  assert.equal(restored.channels, 13);
});
