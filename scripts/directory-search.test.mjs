import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTerms, directoryMatch, filmMatch } from '../src/lib/directory-search.ts';
import { filmCatalog, filmSeconds } from '../src/data/film-catalog.ts';

test('Directory queries support Chinese, English, multiple fields, and full-width abbreviations', () => {
  const terms = normalizeTerms('耳朵也会发出声音 耳声发射 OAE otoacoustic emissions');
  for (const query of ['', ' 耳朵   ＯＡＥ ', 'oae', '发射 otoacoustic', 'EMISSIONS 耳朵']) {
    assert.equal(directoryMatch(terms, query), true);
  }
  assert.equal(directoryMatch(terms, 'OAE 缺失基频'), false);
  assert.equal(filmMatch(terms, 13, '耳声发射 oae'), true);
});

test('An episode lookup matches just one film, including padded and full-width numbers', () => {
  for (const film of filmCatalog) {
    for (const query of [String(film.episode), '第 '+String(film.episode).padStart(2,'0')+' 期', '#'+film.episode]) {
      const matches=filmCatalog.filter(f=>filmMatch(normalizeTerms(f.title), f.episode, query));
      assert.deepEqual(matches.map(f=>f.slug), [film.slug]);
    }
  }
  assert.ok(filmMatch('', 10, '第１０期'));
  assert.ok(!filmMatch('', 10, '1'));
  assert.ok(!filmMatch('', 10, '#00'));
});

test('Displayed runtimes account for the two longer episodes', () => {
  assert.equal(filmSeconds('otoacoustic-emissions'),110);
  assert.equal(filmSeconds('auditory-brainstem-response'),120);
  assert.equal(filmSeconds('timbre-perception'),90);
});
