import { size, type Program } from './ci-map.ts';

// Never encode a measured threshold as a T/C value.
export function ciQuery(index: number, program?: Program, visitId?: string, repeat = false) {
  const q = new URLSearchParams({ e: String(index + 1) });
  if (visitId) {
    q.set('ci', visitId);
    if (repeat) q.set('repeat', '1');
  }
  if (program)
    q.set(
      'b',
      [
        program.low,
        program.high,
        program.mu,
        Number(program.redistribute),
        ...program.sites.flatMap((s) => [s.t, s.c, Number(s.on)]),
      ].join('-'),
    );
  return '?' + q;
}
export function readCIQuery(query: string): { index?: number; program?: Program } {
  const q = new URLSearchParams(query),
    number = Number(q.get('e'));
  const index = Number.isInteger(number) && number >= 1 && number <= size ? number - 1 : undefined;
  const raw = q.get('b') ?? '';
  if (!/^\d{1,4}(-\d{1,4}){39}$/.test(raw)) return { index };
  const [low, high, mu, mode, ...values] = raw.split('-').map(Number);
  if (
    low < 150 ||
    low > 500 ||
    low % 10 ||
    high < 3000 ||
    high > 7000 ||
    high % 100 ||
    mu < 1 ||
    mu > 50 ||
    mode > 1
  )
    return { index };
  const sites = [];
  for (let i = 0; i < size; i++) {
    const [t, c, on] = values.slice(3 * i, 3 * i + 3);
    if (t >= c || c > 100 || on > 1) return { index };
    sites.push({ t, c, on: !!on });
  }
  return { index, program: { low, high, mu, redistribute: !!mode, sites } };
}
