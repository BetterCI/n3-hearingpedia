import { dashboard, formatMetric, periodText, type Metric, type Period, type Sort } from '../lib/film-dashboard';

export function initDashboard(board: HTMLElement) {
  const periods: Period[] = JSON.parse(board.dataset.periods!);
  let period = periods[0];
  const table = board.querySelector('tbody')!;
  const query = board.querySelector('input')!;
  const sort = board.querySelector('select')!;
  const buttons = board.querySelectorAll<HTMLButtonElement>('button[data-days]');
  const films = Array.from(table.rows, element => ({
    slug: element.dataset.slug!, episode: Number(element.dataset.episode), element,
    text: element.querySelector('th')!.textContent!.replace(/\s/g, '').toLowerCase(),
  }));
  const status = board.querySelector<HTMLElement>('[data-status]')!;
  function filter() {
    const term = query.value.replace(/\s/g, '').toLowerCase();
    let matches = 0;
    for (const { text, episode, element } of films) {
      element.hidden = /^\d+$/.test(term) ? Number(term) !== episode : !text.includes(term);
      if (!element.hidden) matches++;
    }
    board.querySelector<HTMLElement>('.no-results')!.hidden = matches !== 0;
    status.textContent = (period ? '近 ' + period.days + ' 天，' : '') + '显示 ' + matches + ' 期短片';
  }

  function render() {
    const { rows, total, max } = dashboard(films, period, sort.value as Sort);
    board.querySelector('[data-dates]')!.textContent = periodText(period);
    const empty = board.querySelector<HTMLElement>('[data-empty]')!;
    empty.hidden = !period || max > 0;
    empty.textContent = '本时段尚未记录到有效播放。' + (sort.value === 'valid' ? '短片按最新期数排列。' : '');
    for (const button of buttons) button.setAttribute('aria-pressed', String(Number(button.dataset.days) === period?.days));
    for (const cell of board.querySelectorAll<HTMLElement>('[data-total]')) {
      const key = cell.dataset.total as Metric;
      cell.textContent = formatMetric(key, total[key]);
    }
    for (const row of rows) {
      const rank = row.element.querySelector<HTMLElement>('[data-rank]')!;
      rank.dataset.rank = String(row.rank ?? 0);
      rank.textContent = String(row.rank ?? '—');
      for (const cell of row.element.querySelectorAll<HTMLElement>('[data-value]')) {
        const key = cell.dataset.value as Metric;
        cell.textContent = formatMetric(key, row[key]);
      }
      const bar = row.element.querySelector<HTMLElement>('.bar')!;
      bar.hidden = !max;
      bar.querySelector('i')!.style.width = (max ? (row.valid ?? 0) / max * 100 : 0) + '%';
      table.append(row.element);
    }
    filter();
  }
  for (const button of buttons) button.addEventListener('click', () => {
    period = periods.find(p => p.days === Number(button.dataset.days))!;
    render();
  });
  board.querySelectorAll<HTMLElement>('[data-controls]').forEach(el => { el.hidden = false; });
  query.addEventListener('input', filter);
  sort.addEventListener('change', render);
  if (query.value || sort.value !== 'valid') render();
}
