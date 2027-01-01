import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync as read } from 'node:fs';
import sharp from 'sharp';
import { collection, speechIDs } from '../src/museum/catalog.ts';
import { pcm, material } from '../src/museum/media.ts';
import { schedule, tasks, headers, csv, byID } from '../src/museum/protocol.ts';
import { render, fs, patchCentre, frames } from '../src/museum/sound.ts';
import { rms, corr } from '../src/lib/studio/core.ts';

const base = 'public/museum/';
const audio = (key) => pcm(Uint8Array.from(read(base + key + '.wav')).buffer);
const peak = (x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
const part = (v, t, d) => v.subarray(frames(t), frames(t + d));
const config = { scope: 'all', language: 'zh', seed: 914, list: 1, paired: false, extras: [] };
test('trial plans distinguish physical settings, zero and inapplicable controls', () => {
  const plan = schedule({ ...config, paired: true });
  for (const [id, expected] of [
    ['precedence', 115], ['salt', 240], ['beats', 0], ['vent', null], ['bounce', null],
  ]) {
    const trials = plan.filter((q) => q.id === id);
    assert.equal(trials.find((q) => q.mode === 0).parameter, byID(id).range[3]);
    assert.equal(trials.find((q) => q.mode === tasks[id].control).parameter, expected);
  }
  const av = schedule({ ...config, scope: 'av', paired: true });
  assert.ok(av.filter((q) => q.mode === 2).every((q) => q.parameter === null));
});
test('List allocation, all 23 tasks, deterministic blocks and language crossover', () => {
  const first = schedule(config);
  assert.deepEqual(first, schedule(config));
  assert.equal(new Set(first.map((q) => q.id)).size, 23);
  assert.notDeepEqual(first, schedule({ ...config, seed: 685 }));
  for (const x of collection) {
    const q = first.find((v) => v.id === x.id);
    assert.notEqual(q.mode, schedule({ ...config, list: 2 }).find((v) => v.id === x.id).mode);
    assert.ok(x.conditions[tasks[x.id].control] && tasks[x.id].prompt.every(Boolean));
  }
  for (const [scope, language, n] of [
    ['all', 'zh', 46],
    ['all', 'both', 58],
    ['speech', 'en', 10],
    ['speech', 'both', 20],
    ['av', 'both', 12],
  ]) {
    const a = schedule({ ...config, scope, language, paired: true });
    assert.equal(a.length, n);
    assert.equal(new Set(a.map((q) => [q.id, q.code, q.mode].join(':'))).size, n);
    assert.ok(a.every((q, i) => !i || q.block >= a[i - 1].block));
  }
  const transitions = new Set();
  for (let list = 1; list <= 4; list++) {
    const a = schedule({
      ...config,
      scope: 'av',
      language: 'both',
      paired: true,
      list,
      extras: [{ language: 'zh', code: 'M03' }],
    });
    assert.equal(a.length, 16);
    const seq = a.filter((q) => q.code === 'local/M03').map((q) => q.mode);
    assert.equal(new Set(seq).size, 4);
    for (let i = 0; i < 3; i++) transitions.add(seq[i] + '>' + seq[i + 1]);
  }
  assert.equal(transitions.size, 12);
});
test('CSV correctly quotes arbitrary text, multilingual data and formula prefixes', () => {
  const s = csv([{ response: '=1+1', notes: '中,"文"\nhello' }]);
  const masked = csv(
    [{ response: 'syllable', session: 'S1', trial: 1, source: 'hidden', condition: 'hidden' }],
    true,
  );
  assert.equal(masked.trim(), 'session,trial,response\r\n"S1","1","syllable"');
  assert.equal(headers.length, 34);
  assert.ok(
    s.startsWith('\ufeff' + headers.join(',')) && s.includes("'=1+1") && s.includes('中,""文""\nhello'),
  );
});
test('Mandarin releases, speech invariant to mouth selection, silent control and real frames', async () => {
  for (const key of ['ba', 'pa', 'ka']) {
    const atlas = sharp(base + 'listening/' + key + '.webp');
    const { width, height } = await atlas.metadata();
    assert.deepEqual([width, height], [3200, 2880]);
    const frame = (k) =>
      atlas
        .clone()
        .extract({ left: (k % 10) * 320, top: Math.floor(k / 10) * 240, width: 320, height: 240 })
        .greyscale()
        .raw()
        .toBuffer();
    for (let n = 0; n < 3; n++) {
      const x = await frame(40 * n + 11),
        y = await frame(40 * n + 17);
      assert.ok(x.reduce((sum, v, i) => sum + Math.abs(v - y[i]), 0) / x.length > 1);
    }
    if (key === 'ka') continue;
    const clip = audio('listening/' + key);
    assert.equal(clip.length, fs * 4.8);
    const signals = [0, 1, 2, 3].map((m) => render('mcgurk', 0, m, { clip, en: false })[0]);
    assert.deepEqual(signals[0], signals[1]);
    assert.deepEqual(signals[0], signals[2]);
    assert.equal(peak(signals[3]), 0);
    for (const t of [0.56, 2.16, 3.76]) {
      assert.ok(rms(part(signals[0], t, 0.28)) > 0.005);
      assert.equal(peak(part(signals[0], t - 0.53, 0.17)), 0);
    }
    assert.ok(peak(signals[0]) < 0.77);
  }
});
test('WAV rejects wrong channel count and truncated material', () => {
  const b = Uint8Array.from(read(base + 'listening/ba.wav'));
  assert.throws(() => pcm(b.slice(0, 4096).buffer));
  b[22] = 2;
  assert.throws(() => pcm(b.buffer));
});
for (const language of ['zh', 'en'])
  for (const id of speechIDs)
    test('Parallel excerpt and controls ' + id + ' ' + language, () => {
      const en = language === 'en',
        key = material(id, language, id === 'phantom');
      assert.equal(key, 'listening/' + id + '-' + language);
      assert.notEqual(material(id, language, true), material(id, language));
      const clip = audio(key),
        input = { clip, en, parallel: true };
      assert.ok(rms(clip) > 0.01 && peak(clip) < 0.83 && clip[0] === 0 && clip.at(-1) === 0);
      if (id === 'sine') {
        input.tracks = JSON.parse(read(base + key + '.json'));
        assert.equal(input.tracks.length, 3);
        for (const track of input.tracks)
          assert.ok(track.length === Math.ceil(clip.length / 80) && track.every((f) => f > 0 && f < fs / 2));
      }
      const p = byID(id).range[3],
        run = (m) => render(id, p, m, input);
      const [a, b] = run(0),
        [c, d] = run(tasks[id].control);
      for (const x of [a, b, c, d])
        assert.ok(peak(x) <= 0.761 && rms(x) > 0.001 && x[0] === 0 && x.at(-1) === 0);
      const dur = clip.length / fs;
      if (id === 'song') {
        assert.equal(a.length, c.length);
        const s = (x, i) => part(x, 0.1 + i * (dur + 0.25), dur);
        assert.deepEqual(s(a, 0), s(c, 0));
        assert.deepEqual(s(a, p - 1), s(c, p - 1));
        assert.ok(corr(s(a, 1), s(c, 1)) < 0.65 && Math.abs(rms(a) / rms(c) - 1) < 0.05);
      } else if (id === 'verbal') {
        assert.equal(c.length - a.length, frames(0.335 * p));
        assert.deepEqual(part(a, 0.1, dur), part(a, 0.1 + dur + 0.025, dur));
      } else if (id === 'restoration') {
        const start = 0.2 + patchCentre(en, true) - 0.04;
        assert.ok(rms(part(a, start, 0.08)) > 0.005);
        assert.equal(peak(part(c, start, 0.08)), 0);
        assert.ok(rms(part(run(3)[0], start, 0.08)) > 0.001);
      } else if (id === 'sine') {
        assert.ok(corr(part(a, 0.15, dur), part(c, dur + 0.6, dur)) > 0.999);
      } else {
        assert.ok(corr(a, b) < 0.8);
        assert.deepEqual(c, d);
      }
    });
