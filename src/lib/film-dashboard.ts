export type Counts = { start: number; valid: number; complete: number; replay: number };
export type Period = { days: number; end: string; counts: Record<string, Counts> };
export type Metric = 'start' | 'valid' | 'rate' | 'replay';
export type Sort = Metric | 'episode';
type Film = { slug: string; episode: number };

const empty = { start: 0, valid: 0, complete: 0, replay: 0 };
function metrics(counts: Counts | null) {
  if (!counts) return { start: null, valid: null, complete: null, rate: null, replay: null };
  const { start, complete } = counts;
  // Independent event windows can occasionally include a finish without its start.
  return { ...counts, rate: start > 0 && complete <= start ? complete / start : null };
}

export function dashboard<T extends Film>(films: T[], period?: Period, sort: Sort = 'valid') {
  const total = { ...empty };
  const rows = films.map(film => {
    const counts = period ? period.counts[film.slug] ?? empty : null;
    if (counts) {
      total.start += counts.start;
      total.valid += counts.valid;
      total.complete += counts.complete;
      total.replay += counts.replay;
    }
    return { ...film, ...metrics(counts), rank: null as number | null };
  });
  // A play that has not reached 10 seconds never occupies a popularity rank.
  rows.sort((a, b) => (b.valid ?? 0) - (a.valid ?? 0) || b.episode - a.episode);
  const max = rows[0]?.valid || 0;
  for (const [i, row] of rows.entries()) {
    if (row.valid) row.rank = rows[i - 1]?.valid === row.valid ? rows[i - 1].rank : i + 1;
  }
  if (sort !== 'valid') rows.sort((a, b) =>
    (b[sort] ?? -1) - (a[sort] ?? -1) || (b.valid ?? 0) - (a.valid ?? 0) || b.episode - a.episode);
  return { rows, total: metrics(period ? total : null), max };
}

const numbers = new Intl.NumberFormat('zh-CN');
export function formatMetric(key: Metric, value: number | null) {
  if (value === null) return '—';
  return key === 'rate' ? (value * 100).toFixed(1) + '%' : numbers.format(value);
}

export function periodText(period?: Period) {
  if (!period) return '暂未获取播放数据，仍可从下方选片观看。';
  const end = new Date(Date.parse(period.end) + 8 * 3600000);
  const display = (date: Date) => date.toISOString().slice(0, 16).replace('T', ' ').replaceAll('-', '.');
  return display(new Date(end.getTime() - period.days * 86400000)) + ' – ' + display(end) + '（北京时间）';
}
