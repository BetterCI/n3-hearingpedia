import {reviewNotice} from '../../data/history/notice.ts';
import { type Lab, type Locale, type Plot, type Control, num, tr, range, clamp } from './core.ts';

export const display = (x: number) => num(x, Math.abs(x) < 0.1 ? 4 : 3);
export const valueText = (c: Control, x: number, l: Locale) =>
  c.options ? tr(c.options[x], l) : display(x) + (c.unit ? ' ' + c.unit : '');
export const describe = (lab: Lab, v: number[], l: Locale) =>
  lab.controls.map((c, i) => tr(c.name, l) + ' ' + valueText(c, v[i], l)).join(' · ');
export const xpos = (lab: Lab, i: number) => lab.axis[5]?.[i] ?? display(lab.axis[1] + i * lab.axis[2]);
// All labels come from curated lab definitions. No query string text enters markup.
const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export function rows(m: Lab, a: Plot, b: Plot) {
  return b.series
    .map(
      (v, i) =>
        '<tr><th scope="row">' +
        esc(xpos(m, i)) +
        '</th><td>' +
        display(a.series[i]) +
        '</td><td>' +
        display(v) +
        '</td><td>' +
        display(v - a.series[i]) +
        '</td></tr>',
    )
    .join('');
}
export function metrics(a: Plot, b: Plot, l: Locale) {
  return b.measures
    .map(([name, v, u], i) => {
      const unit = u ? ' ' + u : '';
      return (
        '<div><span>' +
        esc(tr(name, l)) +
        '</span><b>' +
        display(v) +
        '<small>' +
        unit +
        '</small></b><span>A　' +
        display(a.measures[i][1]) +
        unit +
        '</span></div>'
      );
    })
    .join('');
}
export function limits(a: Plot, b: Plot) {
  const s = [...a.series, ...b.series];
  const low = Math.min(0, ...s),
    high = Math.max(0, ...s);
  return { low, high: high - low < 1e-6 ? 1 : high };
}
export const edge = 14,
  width = 592;
function spacing(m: Lab, n: number) {
  const bars = m.axis[4] === 'bar',
    dx = width / (n - Number(!bars)),
    x0 = edge + (bars ? dx / 2 : 0);
  return { dx, x0 };
}
export function nearest(m: Lab, n: number, fraction: number) {
  const { x0, dx } = spacing(m, n);
  return clamp(Math.round((fraction * 620 - x0) / dx), 0, n - 1);
}
export function chart(m: Lab, a: Plot, b: Plot, index: number) {
  const n = b.series.length,
    { low, high } = limits(a, b),
    mode = m.axis[4];
  const { dx, x0 } = spacing(m, n);
  const x = (i: number) => +(x0 + i * dx).toFixed(2),
    y = (v: number) => +(214 - (198 * (v - low)) / (high - low)).toFixed(2);
  const zero = y(0),
    indexX = x(index);
  const lines = (p: Plot, side: string) => {
    const values = p.series;
    let content = '';
    if (mode === 'bar') {
      const w = Math.min(50, dx * 0.36),
        offset = side === 'a' ? -w : 0;
      content = values
        .map(
          (v, i) =>
            '<rect x="' +
            (x(i) + offset) +
            '" y="' +
            Math.min(zero, y(v)) +
            '" width="' +
            w +
            '" height="' +
            Math.abs(y(v) - zero) +
            '"/>',
        )
        .join('');
    } else if (mode === 'dot') {
      content = values
        .map((v, i) => '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="' + (side === 'a' ? 6 : 3) + '"/>')
        .join('');
    } else {
      const path = values
        .map((v, i) =>
          i ? (mode === 'step' ? 'H' + x(i) + 'V' : 'L' + x(i) + ' ') + y(v) : 'M' + x(i) + ' ' + y(v),
        )
        .join('');
      content = '<path d="' + path + '"/>';
    }
    if (p.mark !== undefined) {
      const xx = x(p.mark),
        yy = y(values[p.mark]);
      content +=
        '<path class="cursor" d="M' +
        xx +
        ' 10V220"/><circle class="pin" cx="' +
        xx +
        '" cy="' +
        yy +
        '" r="' +
        (side === 'a' ? 8 : 5) +
        '"/>';
    }
    return '<g class="trace-' + side + '">' + content + '</g>';
  };
  const ticks = m.axis[5] || n <= 12 ? range(n, (i) => i) : range(5, (i) => Math.round(((n - 1) * i) / 4));
  const labels = ticks
    .map(
      (i) =>
        '<text x="' +
        x(i) +
        '" y="245" text-anchor="' +
        (x(i) < 30 ? 'start' : x(i) > 590 ? 'end' : 'middle') +
        '">' +
        esc(xpos(m, i)) +
        '</text>',
    )
    .join('');
  const grid = range(
    9,
    (i) => '<path d="M14 ' + (16 + i * 24.75) + 'H606 M' + (14 + i * 74) + ' 16V214"/>',
  ).join('');
  return (
    '<g class="lab-grid">' +
    grid +
    '</g><path class="zero" d="M14 ' +
    zero +
    'H606"/>' +
    lines(a, 'a') +
    lines(b, 'b') +
    '<g class="lab-probe"><path d="M' +
    indexX +
    ' 8V220"/><circle cx="' +
    indexX +
    '" cy="' +
    y(b.series[index]) +
    '" r="4"/></g>' +
    labels
  );
}
export function reading(m: Lab, a: Plot, b: Plot, i: number) {
  return (
    xpos(m, i) +
    '　·　A ' +
    display(a.series[i]) +
    '　 B ' +
    display(b.series[i]) +
    '　 Δ ' +
    display(b.series[i] - a.series[i])
  );
}
export function csv(m: Lab, av: number[], bv: number[], l: Locale) {
  const a = m.run(av),
    b = m.run(bv);
  const data = [
    ['C · ' + m.key, l ? 'Teaching simulation' : '教学仿真', reviewNotice[l]],
    ['A', describe(m, av, l)],
    ['B', describe(m, bv, l)],
    [tr(m.axis[0], l), 'A · ' + tr(m.axis[3], l), 'B · ' + tr(m.axis[3], l), 'B − A'],
    ...b.series.map((v, i) => [xpos(m, i), a.series[i], v, v - a.series[i]]),
    [],
    [l ? 'Measure' : '指标', 'A', 'B', l ? 'Unit' : '单位'],
    ...b.measures.map(([s, v, u], i) => [tr(s, l), a.measures[i][1], v, u || '']),
  ];
  return (
    '\uFEFF' +
    data.map((row) => row.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(',')).join('\r\n')
  );
}
