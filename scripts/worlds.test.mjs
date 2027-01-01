import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fs, rms, db, sine, signal, random } from '../src/lib/studio/core.ts';
import { frame } from '../src/lib/studio/dsp.ts';
import { steadyGain, processAudio, program, stimulus } from '../src/lib/hearing-aid.ts';
import { worlds, scenes, models, routes, species } from '../src/worlds/catalog.ts';
import { defaults, pack, unpack, activate, forSlot, profile } from '../src/worlds/settings.ts';
import { path, direct, room, stems, nature, mix } from '../src/worlds/scene.ts';
import { ageChart, lossChart, thresholdAt, erbPowers } from '../src/worlds/plots.ts';
import { ages } from '../src/worlds/ages.ts';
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

test('threshold scales, pointer mapping and population percentiles', () => {
  for (const { width, height, ticks, bounds } of [ageChart, lossChart]) {
    const octave = (width - 122) / Math.log2(ticks.at(-1) / ticks[0]);
    assert.ok(Math.abs(octave - ((height - 83) * 20) / (bounds[1] - bounds[0])) < 0.2);
  }
  for (let index = 0; index < 6; index++) {
    for (let value = -10; value <= 100; value += 5) {
      assert.deepEqual(thresholdAt(76 + index * 100, 52 + (value + 10) * 5), { index, value });
    }
  }
  assert.equal(ages.flat(3).length, 252);
  for (const sex of [0, 1]) {
    for (let age = 0; age <= 79; age++) {
      const d = distribution({ ...p, age, sex });
      if (age < 20) assert.equal(d, undefined);
      else for (let i = 0; i < 7; i++) assert.ok(d[0][i] < d[1][i] && d[1][i] < d[2][i]);
    }
  }
  assert.deepEqual(distribution({ ...p, sex: 1, age: 79 })[2], [21.2, 23.1, 35.4, 41.3, 47.7, 55.3, 65.1]);
});

test('unilateral loss leaves reference ear intact, independent attenuation and recruitment', () => {
  const cfg = { ...p, ...profile(8) };
  const x = nature('bird').slice(0, fs);
  assert.deepEqual(impair(x, cfg, 1), x);
  assert.ok(rms(impair(x, cfg, 0)) < rms(x) / 2);
  assert.deepEqual(impair(x, { ...cfg, atten: false }, 0), x);
  assert.deepEqual(impair(x, { ...cfg, age: 19 }, 0, true), x);
  const relative = (v) => {
    const s = tone(1000).map((x) => x * v);
    return rms(impair(s, cfg, 0)) / rms(s);
  };
  assert.ok(relative(2) > relative(0.01));
  const pure = { ...cfg, ...profile(0) };
  assert.ok(Math.abs(db(rms(impair(x, pure, 0)) / rms(x)) + 17.4) < 0.01);
});

test('deactivated synthesis channel remains off under neighbour spread', () => {
  const x = tone(550, 4096);
  for (const kind of ['sine', 'noise', 'pulse', 'get', 'gen']) {
    for (const dead of [1, 2]) {
      const cfg = { ...p, channels: 2, peaks: 2, dead };
      const off = implant(x, cfg, kind);
      const spread = implant(x, { ...cfg, spread: 0.5 }, kind);
      assert.ok(rms(off.y) > 0);
      assert.deepEqual(spread.y, off.y);
      assert.ok(spread.times[dead - 1].every((at) => at === -1));
      assert.equal(spread.times[2 - dead][0], 16);
    }
  }
});

test('tested animal spans do not attenuate the reference scene under the probe', () => {
  const cfg = defaults('ocean', 'dolphin');
  const x = [tone(625)];
  const ref = render(x, cfg, 'raw').ears[0];
  for (const id of ['dolphin', 'cricket']) {
    const y = render(x, cfg, id).ears[0];
    const projection = y.reduce((s, v, i) => s + v * ref[i], 0) / ref.reduce((s, v) => s + v * v, 0);
    assert.ok(Math.abs(projection - 1) < 0.01);
    assert.ok(rmsError(ref, y) > 0.1);
  }
  assert.equal(render(x, cfg, 'sonify').snr, null);
});

test('ERB-rate power covers every band and sums to window-corrected mean square', () => {
  const flat = erbPowers(new Float64Array(256).fill(1));
  assert.equal(flat.length, 32);
  assert.ok(flat.every((v) => v > 0));
  const rng = random(40);
  for (const x of [tone(1000, 256), signal(256, () => rng() - 0.5), signal(256, (i) => (-1) ** i)]) {
    const { samples, mag } = frame(x, 0, 256);
    const power = erbPowers(mag).reduce((a, b) => a + b);
    assert.ok(Math.abs(power - rms(samples) ** 2 / (3 / 8)) < 1e-10);
  }
});

test('source SNR reflects gain limits, ambience and solo, independently of device processing', () => {
  const plan = defaults('restaurant', 'focus');
  const tracks = [250, 500, 750, 1000].map((f) => tone(f, 3200));
  for (const id of ['raw', 'focus', 'remote', 'denoise', 'extract']) {
    assert.ok(Math.abs(mix(tracks, { ...plan, snr: 7 }, id).snr - 7) < 1e-5);
  }
  assert.equal(mix(tracks, { ...plan, solo: 0 }, 'raw').snr, null);
  const ambient = { ...plan, talkers: 0, snr: -15 };
  assert.ok(mix(tracks, ambient, 'raw').snr > -15);
  plan.tracks[3].mute = true;
  assert.equal(mix(tracks, ambient, 'raw').snr, null);
});

test('slow speech preserves late keywords and accelerated speech suppresses folded high frequencies', () => {
  const late = tone(500, fs * 2.8).map((v, i) => (i / fs > 2.56 ? v : 0));
  const [slow] = stems({ ...p, speed: 0.75 }, { voices: [late, late, late] });
  assert.ok(rms(slow.slice(fs * 3.8, fs * 4)) > 0.01);
  const test = tone(1000).map((v, i) => v + 0.07 * sine(7200, i / fs));
  const [fast] = stems({ ...p, speed: 1.25 }, { voices: [test, test, test] });
  const mag = frame(fast, fs / 2, 4096).mag;
  assert.ok(db(mag[1792] / mag[320]) < -40); // 7.2 kHz × 1.25 would fold to 7 kHz.
});

test('probe carrier and round-trip timing stay consistent across time scales and media', () => {
  for (const id of ['bat', 'dolphin', 'beluga']) {
    for (const rate of [-1, 0, 1]) {
      const cfg = { ...p, rate, echo: 3, offset: 500 };
      const { delay, speed, frequency, source } = mapping(cfg, id);
      assert.equal(delay, 6 / (id === 'bat' ? 343 : 1500));
      assert.equal(frequency, source * speed + 500);
      assert.ok(1.22 * frequency < fs / 2);
      const echoStart = Math.round((delay * fs) / speed);
      const x = translated(echoStart + 2048, cfg, id);
      const width = Math.ceil((0.0012 * fs) / speed);
      const main = rms(x.slice(0, width));
      const echo = rms(x.slice(echoStart, echoStart + width));
      assert.ok(Math.abs(echo / main - 0.48) < 0.003);
    }
  }
});

test('maximum monitor level and extreme configurations preserve shared peak headroom', async () => {
  const x = signal(4096, (i) => (i % 37 ? -0.95 : 1));
  const cfg = {
    ...defaults('class', 'get'), match: true, channels: 20, peaks: 20, cut: 320,
    shift: 3, spread: 0.5, dead: 10, width: 6, bands: 36, high: 100000, ratio: 5,
    smear: 8, blur: 75, left: Array(6).fill(100), right: Array(6).fill(100),
  };
  cfg.tracks[0].dist = 0.5;
  cfg.tracks[0].vol = 150;
  for (const slots of [['linear', 'loss', 'get', 'custom'], ['wdrc', 'gen', 'bimodal', 'mono']]) {
    const results = compare({ ...cfg, slots }, { voices: [], local: x });
    for (const r of results) {
      assert.ok(r.peak > 0 && r.scale > 0 && r.peak * r.scale <= 0.280001);
      assert.ok(Math.abs(r.energy * r.scale - results[0].energy * results[0].scale) < 1e-6);
      if (r.model === 'mono') assert.equal(rms(r.ears[1]), 0);
      const data = new DataView(await wav(r, 0.5).arrayBuffer());
      for (let i = 44; i < data.byteLength; i += 2) {
        assert.ok(Math.abs(data.getInt16(i, true)) <= Math.ceil(0.14 * 32767));
      }
    }
  }
});
