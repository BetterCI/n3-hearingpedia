import test from 'node:test';
import assert from 'node:assert/strict';
import { filmSender, observeFilm } from '../src/scripts/film-stats.ts';
import { filmReport, summarizeFilms } from './film-report.mjs';

function player(duration = 100) {
  const events = [];
  const video = Object.assign(new EventTarget(), { duration, currentTime: 0, seeking: false, paused: true });
  observeFilm(video, name => events.push(name));
  function fire(type, at = video.currentTime) {
    video.currentTime = at;
    if (type === 'playing') video.paused = false;
    if (type === 'pause' || type === 'ended') video.paused = true;
    if (type === 'seeking') video.seeking = true;
    if (type === 'seeked') video.seeking = false;
    video.dispatchEvent(new Event(type));
  }
  function seek(to) {
    fire('seeking', to);
    fire('timeupdate');
    fire('seeked');
  }
  return { events, video, fire, seek };
}

const full = ['start', '10s', 'p25', 'p50', 'p75', 'p90', 'complete'];

test('a play request, pause, buffering and resume never count extra starts', () => {
  const { fire, events } = player();
  fire('play');
  assert.deepEqual(events, []);
  fire('playing');
  fire('pause', 6);
  fire('playing');
  fire('waiting', 9.9);
  assert.deepEqual(events, ['start']);
  fire('playing');
  fire('timeupdate', 10);
  assert.deepEqual(events, ['start', '10s']);
  fire('timeupdate', 94.99);
  assert.deepEqual(events, full.slice(0, -1));
  fire('timeupdate', 95);
  fire('pause', 100);
  fire('ended');
  assert.deepEqual(events, full);
});

test('scrubbing straight to the end does not give credit or a qualifying replay', () => {
  const { fire, seek, video, events } = player(90);
  fire('playing');
  fire('timeupdate', 3);
  video.seeking = true;
  fire('timeupdate', 88);
  seek(88);
  fire('playing');
  fire('ended', 90);
  assert.deepEqual(events, ['start']);
  seek(0);
  fire('playing');
  fire('timeupdate', 10);
  assert.deepEqual(events, ['start', 'start', '10s']);
});

test('separate, repeated and overlapping sections only contribute their union to progress', () => {
  const { fire, seek, events } = player();
  fire('playing');
  for (let i = 0; i < 8; i++) {
    fire('timeupdate', 12);
    seek(0);
  }
  assert.deepEqual(events, ['start', '10s']);
  fire('pause');
  seek(72);
  fire('playing');
  fire('timeupdate', 92);
  assert.deepEqual(events, ['start', '10s', 'p25']);
  seek(10);
  fire('timeupdate', 80);
  assert.deepEqual(events, full.slice(0, -1));
  fire('timeupdate', 95);
  assert.deepEqual(events, full);
});

test('a completed film restarted from the beginning gets a fresh set of milestones', () => {
  const { fire, seek, events } = player(120);
  fire('playing');
  fire('ended', 120);
  seek(0);
  fire('playing');
  fire('pause', 4);
  fire('playing');
  assert.deepEqual(events, [...full, 'start', 'replay']);
  fire('timeupdate', 114);
  assert.deepEqual(events, [...full, 'start', 'replay', ...full.slice(1)]);
});

test('a delayed counter flushes once and a blocked or broken counter is harmless', () => {
  const script = new EventTarget();
  const received = [];
  let counter;
  const send = filmSender(script, () => counter);
  send('start');
  send('10s');
  counter = { count: data => received.push(data) };
  script.dispatchEvent(new Event('load'));
  script.dispatchEvent(new Event('load'));
  send('p25');
  counter = { count() { throw new Error('blocked'); } };
  assert.doesNotThrow(() => send('p50'));
  const failed = new EventTarget();
  const blocked = filmSender(failed, () => counter);
  failed.dispatchEvent(new Event('error'));
  counter = { count: data => received.push(data) };
  blocked('p75');
  assert.deepEqual(received, ['start', '10s', 'p25']);
});

test('film report excludes page views, combines pages and uses all starts as the denominator', async () => {
  const pages = [
    [{ path_id: 1, path: 'film.room-acoustics.start', count: 4, event: true },
     { path_id: 2, path: 'film.room-acoustics.start', count: 9, event: false }],
    [{ path_id: 3, path: 'film.room-acoustics.complete', count: 3, event: true },
     { path_id: 4, path: 'film.masking.srt', count: 1, event: true }],
  ];
  const { films } = await filmReport({ token: 'fixture', fetcher: async (url, init) => {
    assert.equal(init.redirect, 'error');
    if (pages.length === 1) assert.deepEqual(url.searchParams.getAll('exclude_paths'), ['1', '2']);
    return { ok: true, json: async () => ({ hits: pages.shift(), more: pages.length > 0 }) };
  } });
  assert.equal(films.length, 2);
  assert.equal(films[0].completionRate, 0.75);
  assert.equal(films[1].completionRate, null);
  assert.equal(films[1].srt, 1);
  assert.deepEqual(summarizeFilms([]), []);
  await assert.rejects(filmReport({ token: 'fixture', site: 'https://example.org' }), /Invalid GoatCounter/);
});
