import type { Chart, Matrix } from '../lib/research/common';
export function element<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '', cls = '') {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = cls;
  parent.append(e);
  return e;
}
export function table(host: HTMLElement, [head, ...rows]: Matrix) {
  const grid = element(element(host, 'div', '', 'as-table'), 'table'),
    header = element(element(grid, 'thead'), 'tr'),
    body = element(grid, 'tbody');
  head.forEach((h) => element(header, 'th', String(h)));
  rows.forEach((row) => {
    const tr = element(body, 'tr');
    row.forEach((v) => element(tr, 'td', String(v)));
  });
}
export function plot(parent: HTMLElement, c: Chart, dark = false) {
  const wrap = element(parent, 'div', '', 'rx-graph');
  if (!dark) element(wrap, 'b', c.title);
  const ns = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(ns, 'svg');
  wrap.append(svg);
  const W = dark ? 500 : 355,
    H = dark ? 226 : 200;
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', c.title + '，横轴为' + c.axis);
  function shape(name: string, attrs: Record<string, number | string>, text = '') {
    const n = document.createElementNS(ns, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    n.textContent = text;
    svg.append(n);
    return n;
  }
  const colors = dark
    ? ['#75edd5', '#ffbd8c', '#c5adff', '#9ed4ff']
    : ['#116e76', '#7046bc', '#a85126', '#2d64b3'];
  const fg = dark ? '#c9d7ef' : '#525975',
    grid = dark ? '#394965' : '#e9ebf3';
  const label = (x: number, y: number, value: string, anchor = 'middle') =>
    shape('text', { x, y, fill: fg, 'font-size': dark ? 14 : 12, 'text-anchor': anchor }, value);
  const lo = c.x[0],
    hi = c.x.at(-1)!;
  if (c.heat) {
    const w = (W - 70) / c.x.length,
      h = (H - 63) / c.lines.length;
    const max = c.heatMax ?? Math.max(1e-8, ...c.lines.flatMap((l) => Array.from(l.data)));
    const rgb = (v: number) => {
      const t = Math.sqrt(Math.min(1, Math.max(0, v / max)));
      return (
        'rgb(' +
        Math.round(26 + 226 * t * t) +
        ',' +
        Math.round(39 + 191 * t) +
        ',' +
        Math.round(85 + 116 * Math.sin(Math.PI * t)) +
        ')'
      );
    };
    c.lines.forEach((l, j) => {
      const y = H - 46 - h * (j + 1);
      if (j % 2 === 0) label(47, y + h / 2 + 4, l.name, 'end');
      c.x.forEach((v, i) => {
        const node = shape('rect', { x: 53 + i * w, y, width: w + 0.2, height: h + 0.2, fill: rgb(l.data[i]) });
        const t = document.createElementNS(ns, 'title');
        t.textContent = v + ' ms · ' + l.name + ' Hz · ' + l.data[i].toFixed(3) + ' µV²';
        node.append(t);
      });
    });
    for (let j = 0; j <= 4; j++) {
      const i = Math.round((j * (c.x.length - 1)) / 4);
      label(53 + (i + 0.5) * w, H - 27, String(c.x[i]));
    }
    label(W / 2 + 18, H - 5, c.axis);
    const legend = element(wrap, 'div', '', 'rx-legend');
    element(legend, 'span', '0');
    const bar = element(legend, 'span');
    bar.style.cssText =
      'background:linear-gradient(to right,' +
      [0, 0.0625, 0.25, 0.5625, 1].map((x) => rgb(x * max)).join(',') +
      ');width:105px;height:10px;margin-top:5px';
    element(legend, 'span', max.toFixed(2) + ' µV² · 统一色阶');
    return;
  }
  let min = Infinity,
    max = -Infinity;
  for (const l of c.lines)
    for (let i = 0; i < l.data.length; i++) {
      const v = l.data[i];
      if (Number.isFinite(v)) {
        min = Math.min(min, v);
        max = Math.max(max, v);
      }
    }
  if (!Number.isFinite(min)) {
    min = 0;
    max = 1;
  }
  if (c.bounds) [min, max] = c.bounds;
  else {
    const pad = (max - min) * 0.08 || 1;
    min -= pad;
    max += pad;
  }
  const x = (v: number) => 53 + (W - 70) * (lo === hi ? 0.5 : (v - lo) / (hi - lo));
  const y = (v: number) => H - 46 - ((H - 63) * (v - min)) / (max - min);
  function tick(n: number) {
    return String(Math.abs(n) < 1e-8 ? 0 : +n.toPrecision(3));
  }
  for (let k = 0; k <= 4; k++) {
    const value = min + ((max - min) * k) / 4,
      p = y(value);
    shape('line', { x1: 53, y1: p, x2: W - 17, y2: p, stroke: grid });
    label(47, p + 4, tick(value), 'end');
  }
  const marks = c.x.length <= 7 ? c.x : Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4);
  for (const v of marks) {
    shape('line', { x1: x(v), y1: 17, x2: x(v), y2: H - 46, stroke: grid });
    label(x(v), H - 27, tick(v));
  }
  label(W / 2 + 18, H - 5, c.axis);
  const legend = element(wrap, 'div', '', 'rx-legend');
  c.lines.forEach((l, j) => {
    const color = colors[j % colors.length];
    let path = '',
      pen = false;
    c.x.forEach((v, i) => {
      const a = l.data[i];
      if (!Number.isFinite(a)) {
        pen = false;
        return;
      }
      path += (pen ? 'L' : 'M') + x(v).toFixed(2) + ' ' + y(a).toFixed(2);
      pen = true;
    });
    shape('path', {
      d: path,
      stroke: color,
      'stroke-width': 1.9,
      fill: 'none',
      'stroke-linejoin': 'round',
      'stroke-dasharray': j === 1 && c.lines.length > 1 ? '6 3' : 'none',
    });
    if (l.points ?? (c.points || c.x.length < 12))
      c.x.forEach((v, i) => {
        const a = l.data[i];
        if (!Number.isFinite(a)) return;
        const pt = shape('circle', { cx: x(v), cy: y(a), r: 3.8, fill: color });
        const title = document.createElementNS(ns, 'title');
        title.textContent = l.name + ' · ' + tick(v) + ' / ' + tick(a);
        pt.append(title);
      });
    const name = element(legend, 'span');
    element(name, 'i').style.background = color;
    name.append(l.name);
  });
}
