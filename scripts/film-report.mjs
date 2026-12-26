// Private, read-only summary. Only fetch-film-dashboard.mjs may project the approved
// fields for publication. Never expose raw API results or the full CLI report.
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import analytics from '../src/data/analytics.json' with { type: 'json' };

export function summarizeFilms(hits) {
  const films = new Map();
  for (const hit of hits) {
    if (!hit.event) continue;
    const match = /^film\.([a-z0-9-]+)\.(start|10s|p25|p50|p75|p90|complete|replay|srt)$/.exec(hit.path);
    if (!match) continue;
    if (!Number.isSafeInteger(hit.count) || hit.count < 0) throw new Error('Invalid film count');
    const [, slug, action] = match;
    if (!films.has(slug)) films.set(slug, {
      slug, start: 0, '10s': 0, p25: 0, p50: 0, p75: 0, p90: 0, complete: 0, replay: 0, srt: 0,
    });
    films.get(slug)[action] += hit.count;
  }
  return Array.from(films.values(), row => ({
    ...row, completionRate: row.start ? row.complete / row.start : null,
  })).sort((a, b) => b.start - a.start || a.slug.localeCompare(b.slug));
}

export async function filmReport({ token, days = 30, site = analytics.site, now = new Date(), fetcher = fetch }) {
  if (!token) throw new Error('需要在本地环境中配置只读 GOATCOUNTER_API_TOKEN。');
  if (!/^https:\/\/[a-z0-9-]+\.goatcounter\.com\/?$/.test(site)) throw new Error('Invalid GoatCounter site');
  if (!Number.isInteger(days) || days < 1 || days > 365) throw new Error('统计天数须为 1 至 365 的整数。');
  const end = new Date(now);
  end.setUTCMinutes(0, 0, 0);
  const start = new Date(end.getTime() - days * 86400000);
  const ids = new Set();
  const hits = [];
  for (;;) {
    const url = new URL('/api/v0/stats/hits', site);
    url.search = new URLSearchParams({ start: start.toISOString(), end: end.toISOString(), limit: '100' });
    for (const id of ids) url.searchParams.append('exclude_paths', String(id));
    const response = await fetcher(url, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      redirect: 'error', signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`GoatCounter HTTP ${response.status}`);
    const page = await response.json();
    if (!Array.isArray(page.hits) || typeof page.more !== 'boolean') throw new Error('Invalid hits response');
    for (const hit of page.hits) {
      if (!Number.isSafeInteger(hit.path_id) || ids.has(hit.path_id)) throw new Error('Invalid or repeated path ID');
      ids.add(hit.path_id);
      if (hit.event) hits.push(hit);
    }
    if (!page.more) break;
    if (!page.hits.length || ids.size > 5000) throw new Error('Unexpected GoatCounter pagination');
    await delay(300);
  }
  return { start, end, films: summarizeFilms(hits) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { start, end, films } = await filmReport({
      token: process.env.GOATCOUNTER_API_TOKEN, site: process.env.PUBLIC_GOATCOUNTER_SITE || analytics.site,
      days: Number(process.argv[2] ?? 30),
    });
    console.log(start.toISOString(), '—', end.toISOString());
    if (!films.length) console.log('该时段尚未收到短片事件。');
    else console.table(films.map(f => ({
      词条: f.slug, 播放: f.start, 有效: f['10s'], '25%': f.p25, '50%': f.p50, '75%': f.p75, '90%': f.p90,
      完播: f.complete, 完播率: f.completionRate === null ? '—' : (100 * f.completionRate).toFixed(1) + '%',
      重播: f.replay, 字幕点击: f.srt,
    })));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
