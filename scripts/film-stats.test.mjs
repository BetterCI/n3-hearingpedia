import test from 'node:test';
import assert from 'node:assert/strict';
import { filmSender, initFilmStats, observeFilm } from '../src/scripts/film-stats.ts';
import { filmReport, summarizeFilms } from './film-report.mjs';
import { fetchFilmDashboard } from './fetch-film-dashboard.mjs';
import { filmCatalog, filmAnchor } from '../src/data/film-catalog.ts';
import { dashboard, formatMetric, periodText } from '../src/lib/film-dashboard.ts';
import { access } from 'node:fs/promises';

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

test('one listener set sends distinct event formats and either provider can work alone', () => {
  const saved = { document: globalThis.document, window: globalThis.window };
  try {
    for (const mode of ['both', 'preview', 'baidu', 'goat', 'blocked-goat', 'blocked-baidu', 'throws-baidu']) {
      const video = Object.assign(new EventTarget(), { duration: 100, currentTime: 0, paused: false });
      const link = new EventTarget();
      const section = {
        dataset: { film: 'auditory-illusion' },
        querySelector: selector => ({ video, h2: { textContent: '雨中长音' }, '[data-film-subtitles]': link })[selector],
      };
      const gc = [], bd = [];
      globalThis.document = { querySelectorAll: () => [section] };
      globalThis.window = {
        goatcounter: { count: event => gc.push(event) },
        _hmt: mode === 'throws-baidu' ? { push() { throw new Error('blocked'); } } : bd,
      };
      const goat = ['preview', 'baidu'].includes(mode) ? null : new EventTarget();
      const baidu = ['preview', 'goat'].includes(mode) ? null : new EventTarget();
      initFilmStats(goat, baidu);
      initFilmStats(goat, baidu);
      if (mode === 'blocked-goat') goat.dispatchEvent(new Event('error'));
      if (mode === 'blocked-baidu') baidu.dispatchEvent(new Event('error'));
      video.dispatchEvent(new Event('playing'));
      video.currentTime = 95;
      video.dispatchEvent(new Event('timeupdate'));
      link.dispatchEvent(new Event('click'));
      const actions = [...full, 'srt'];
      const expectedGc = goat && mode !== 'blocked-goat' ? actions : [];
      assert.deepEqual(gc.map(e => e.path), expectedGc.map(action => 'film.auditory-illusion.' + action), mode);
      assert(gc.every(e => e.event && e.no_session && e.referrer === ''), mode);
      const expectedBd = baidu && !['blocked-baidu', 'throws-baidu'].includes(mode)
        ? ['开始播放', '有效播放 10 秒', '进度 25%', '进度 50%', '进度 75%', '进度 90%', '完播 95%', '字幕下载点击'] : [];
      assert.deepEqual(bd, expectedBd.map(action => ['_trackEvent', '听觉科普短片', action, '雨中长音']), mode);
    }
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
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

test('film catalogue has contiguous episodes, unique players and local thumbnails', async () => {
  assert.ok(filmCatalog.length >= 65);
  assert.equal(new Set(filmCatalog.map(f => f.slug)).size, filmCatalog.length);
  const players = filmCatalog.map(f => f.concept + '#' + filmAnchor(f));
  assert.equal(new Set(players).size, filmCatalog.length);
  for (const [i, film] of filmCatalog.entries()) {
    assert.equal(film.episode, i + 1);
    await access(new URL('../public/video/' + film.slug + '/thumb.webp', import.meta.url));
  }
  const illusions = filmCatalog.filter(f => f.concept === 'auditory-illusion');
  assert.deepEqual(illusions.map(filmAnchor).slice(0, 3), ['film', 'film-shepard-scale', 'film-stream-bounce']);
  assert.ok(players.includes('timbre-perception#film-sound-and-texture'));
  assert.deepEqual(players.slice(35, 40), [
    'spatial-hearing#film-precedence-effect',
    'room-acoustics#film-auditory-distance',
    'temporal-resolution#film-gap-detection',
    'binaural-hearing#film-binaural-unmasking',
    'microphone#film-microphone-array',
  ]);
  assert.deepEqual(players.slice(40,45), [
    'pure-tone-audiometry#film',
    'hearing-loss#film',
    'auditory-filter#film',
    'cochlear-implant-coding-strategies#film',
    'channel-interaction#film',
  ]);
  assert.deepEqual(players.slice(45,50), [
    'frequency-resolution#film',
    'signal-detection-theory#film',
    'speech-redundancy#film',
    'speech-enhancement-and-noise-reduction#film',
    'hearing-aid-benefit-and-outcomes#film',
  ]);
  assert.deepEqual(players.slice(50,60), [
    'adaptive-psychophysical-measurement#film',
    'amplitude-modulation#film',
    'sound-pressure-level#film',
    'nonlinearity-and-distortion#film',
    'wide-dynamic-range-compression#film',
    'interaural-time-difference#film',
    'interaural-level-difference#film',
    'active-auditory-sensing#film',
    'coherence-and-correlation#film',
    'binaural-integration#film',
  ]);
  assert.deepEqual(players.slice(60,65), [
    'temporal-envelope#film',
    'spectrum-and-power-spectral-density#film',
    'harmonicity#film',
    'digital-signal-processing#film',
    'confusion-matrix#film',
  ]);
});

test('only approved film metrics reach the two public windows', async () => {
  const now = new Date('2026-12-26T07:33:00Z');
  const hits = ['film.masking.start', 'film.masking.10s', 'film.masking.complete', 'film.masking.replay',
    'film.masking.srt', 'film.masking.p90', 'film.unpublished.start', '/other'].map((path, i) =>
    ({ path_id: i + 1, path, event: true, count: 10 - i, title: 'untrusted' }));
  const dates = [];
  const reports = await fetchFilmDashboard({ token: 'fixture', now, fetcher: async url => {
    dates.push(url.searchParams.get('start'));
    return { ok: true, json: async () => ({ hits, more: false }) };
  } });
  assert.deepEqual(dates, ['2026-11-26T07:00:00.000Z', '2026-12-19T07:00:00.000Z']);
  assert.deepEqual(reports, [30, 7].map(days => ({ days, end: '2026-12-26T07:00:00.000Z',
    counts: { masking: { start: 10, valid: 9, complete: 8, replay: 7 } } })));
  assert.match(periodText(reports[1]), /2026\.12\.19 15:00 .*2026\.12\.26 15:00/);
});

test('unavailable periods are distinct from a complete report with no events', async () => {
  const warnings = [];
  let calls = 0;
  const reports = await fetchFilmDashboard({ token: 'fixture', warn: warning => warnings.push(warning),
    fetcher: async () => {
      if (!calls++) throw new Error('do not publish this error');
      return { ok: true, json: async () => ({ hits: [], more: false }) };
    } });
  assert.deepEqual(reports.map(p => p.days), [7]);
  assert.equal(warnings.length, 1);
  assert.doesNotMatch(warnings[0], /do not publish/);
  assert.deepEqual(await fetchFilmDashboard({ token: '' }), []);
  assert.equal(dashboard(filmCatalog).total.start, null);
  const board = dashboard(filmCatalog, reports[0]);
  assert.equal(board.total.start, 0);
  assert.ok(board.rows.every(r => r.rate === null && r.rank === null));
  assert.equal(formatMetric('rate', null), '—');
});

test('ranks use 10-second plays, rates use all starts and alternate sorts preserve rank', () => {
  const period = { counts: {
    masking: { start: 4, valid: 3, complete: 2, replay: 0 },
    'listening-effort': { start: 12, valid: 3, complete: 1, replay: 1 },
    'hearing-aid': { start: 2, valid: 2, complete: 2, replay: 1 },
  } };
  const board = dashboard(filmCatalog, period);
  assert.equal(board.total.rate, 5 / 18);
  assert.equal(formatMetric('rate', board.total.rate), '27.8%');
  assert.equal(board.total.replay, 2);
  assert.deepEqual(board.rows.slice(0, 4).map(r => r.rank), [1, 1, 3, null]);
  assert.equal(dashboard(filmCatalog, period, 'start').rows[0].slug, 'listening-effort');
  const top = dashboard(filmCatalog, period, 'rate').rows[0];
  assert.equal(top.slug, 'hearing-aid');
  assert.equal(top.rank, 3);
  period.counts.masking.complete = 5;
  assert.equal(dashboard(filmCatalog, period).rows.find(r => r.slug === 'masking').rate, null);
});
