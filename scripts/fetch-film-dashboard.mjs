import { setTimeout as delay } from 'node:timers/promises';
import { filmCatalog } from '../src/data/film-catalog.ts';
import { filmReport } from './film-report.mjs';

const allowed = new Set(filmCatalog.map(film => film.slug));

export async function fetchFilmDashboard({ site, token, now = new Date(), fetcher = fetch, warn = console.warn }) {
  if (!token) return [];
  const periods = [];
  // Use a single clock so both rolling windows end at exactly the same hour.
  for (const days of [30, 7]) {
    try {
      const report = await filmReport({ site, token, now, days, fetcher });
      const counts = {};
      for (const film of report.films) {
        if (!allowed.has(film.slug)) continue;
        const row = { start: film.start, valid: film['10s'], complete: film.complete, replay: film.replay };
        if (!Object.values(row).every(n => Number.isSafeInteger(n) && n >= 0)) throw new Error('Invalid counts');
        counts[film.slug] = row;
      }
      periods.push({ days, end: report.end.toISOString(), counts });
    } catch {
      // A failed or incomplete report must never turn into a table of zeroes.
      warn('::warning::GoatCounter film statistics unavailable for ' + days + ' days');
    }
    if (days === 30) await delay(350);
  }
  return periods;
}
