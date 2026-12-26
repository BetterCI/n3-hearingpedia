import { assign, electrode, indices, mapped, places, size, type Program } from '../lib/ci-map';
import { mint, gold, violet } from './real-ear-plot';
import type { tabs } from '../data/ci-map';
export type View = (typeof tabs)[number][0];
const el = (id: string) => document.getElementById(id)!;
const ink = '#c9d6ed',
  grid = '#32405b';
export function chartInfo(
  title: string,
  labels: [string, string][],
  note: string,
  values: [string, string, string?][],
) {
  el('chart-title').textContent = title;
  el('chart-note').textContent = note;
  el('chart-alt').textContent = values.map(([k, v]) => k + ' ' + v).join('，');
  el('legend').innerHTML = labels
    .map(([name, c]) => `<span><i style="border-color:${c};border-top-style:solid"></i>${name}</span>`)
    .join('');
  el('readings').innerHTML = values
    .map(([k, v, c]) => `<span>${k}<b style="color:${c || ink}">${v}</b></span>`)
    .join('');
}
export function drawChart(
  svg: SVGSVGElement,
  view: View,
  a: Program,
  b: Program,
  index: number,
  input: number,
  compare: boolean,
  select: (n: number) => void,
) {
  const w = svg.clientWidth,
    h = svg.clientHeight;
  if (!w || !h || view === 'listen') return;
  const small = w < 450,
    curve = view === 'curve',
    freq = view === 'bands';
  const l = small ? 31 : 43,
    r = w - (small ? 12 : 22),
    u = 34,
    d = h - 35;
  const dx = (r - l) / size;
  const x = (i: number) => (curve ? l + ((i + 60) / 60) * (r - l) : l + dx * (i + 0.5));
  const y = (v: number) => d - (d - u) * (freq ? Math.log(v / 150) / Math.log(7000 / 150) : v / 100);
  const label = (cx: number, cy: number, value: string, color = ink, anchor = 'middle') =>
    `<text fill="${color}" x="${cx}" y="${cy}" text-anchor="${anchor}" dominant-baseline="central">${value}</text>`;
  const line = (x1: number, y1: number, x2: number, y2: number, c = grid, width = 1, dash = '') =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${width}" stroke-dasharray="${dash}" stroke-linecap="round"/>`;
  const dot = (cx: number, cy: number, color: string, radius = 4, fill = color) =>
    `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${fill}" stroke="${color}" stroke-width="1.6"/>`;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  let html =
    label(0, 10, freq ? '输入频率 · Hz' : '相对水平', ink, 'start') +
    label(w, 10, curve ? '相对输入 · dB' : '低频端 → 高频端', ink, 'end');
  if (!curve)
    html += `<rect x="${x(index) - dx * 0.47}" y="${u - 9}" width="${dx * 0.94}" height="${d - u + 38}" rx="7" fill="#99cfee1c" stroke="#99cfee55"/>`;
  const ticks = freq ? [150, 250, 500, 1000, 2000, 4000, 7000] : [0, 20, 40, 60, 80, 100];
  for (const v of ticks)
    html +=
      line(l, y(v), r, y(v)) + label(l - 6, y(v), freq && v >= 1000 ? v / 1000 + 'k' : String(v), ink, 'end');
  if (curve) {
    for (let v = -60; v <= 0; v += 10) html += line(x(v), u, x(v), d) + label(x(v), d + 19, String(v));
    html += line(x(input), u, x(input), d, ink, 1, '4 4');
    for (const [p, c] of [
      [b, mint],
      [a, violet],
    ] as const) {
      const value = (v: number) => mapped(p.sites[index], v, p.mu);
      // A vertical edge at the gate keeps the T discontinuity distinct from a sloped segment.
      const points = [
        x(-60) + ',' + y(0),
        x(-50) + ',' + y(0),
        ...Array.from({ length: 201 }, (_, k) => {
          const v = k / 4 - 50;
          return x(v) + ',' + y(value(v));
        }),
      ];
      html += `<polyline points="${points.join(' ')}" fill="none" stroke="${c}" stroke-width="${p === a ? 2 : 3.2}" stroke-dasharray="${p === a ? '6 4' : ''}"/>`;
      html += dot(x(input), y(value(input)), c, p === a ? 6 : 3.5, p === a ? 'none' : c);
    }
  } else {
    const bandsA = assign(a),
      bandsB = assign(b);
    for (const i of indices) {
      const cx = x(i),
        s = b.sites[i],
        ref = a.sites[i],
        width = Math.min(21, dx * 0.45);
      const siteName = small ? String(i + 1) : electrode(i);
      html += label(cx, d + 18, siteName, i === index ? mint : s.on ? ink : '#9ca5b7');
      if (freq) {
        const current = bandsB[i],
          old = bandsA[i];
        const bar = (pos: number, lo: number, hi: number, color: string, bw: number) =>
          `<rect x="${pos - bw / 2}" y="${y(hi)}" width="${bw}" height="${y(lo) - y(hi)}" fill="${color}" rx="2"/>`;
        if (compare && old) html += bar(cx - width * 0.5, old.lo, old.hi, violet, width * 0.54);
        if (current)
          html += bar(
            compare ? cx + width * 0.27 : cx,
            current.lo,
            current.hi,
            mint,
            width * (compare ? 0.76 : 1),
          );
        const place = places[i];
        html += line(
          cx - width * 0.7,
          y(Math.sqrt(place.lo * place.hi)),
          cx + width * 0.7,
          y(Math.sqrt(place.lo * place.hi)),
          gold,
          1.7,
        );
      } else {
        if (compare && ref.on) {
          const ax = cx - width * 0.68;
          html +=
            line(ax, y(ref.c), ax, y(ref.t), violet, 2) +
            line(ax - 2, y(ref.c), ax + 2, y(ref.c), violet, 2) +
            line(ax - 2, y(ref.t), ax + 2, y(ref.t), violet, 2);
        }
        if (s.on) {
          const bx = cx + (compare ? width * 0.2 : 0);
          html +=
            line(bx, y(s.t), bx, y(s.c), i === index ? '#63d8c887' : '#79ead434', width * 0.78) +
            line(bx, y(s.t), bx, y(s.c), mint, 1.4);
          html += dot(bx, y(s.t), mint, small ? 2.6 : 4) + dot(bx, y(s.c), gold, small ? 2.6 : 4);
          if (i === index && !small) {
            if (s.t >= 6) html += label(bx, y(s.t) + 14, String(s.t), mint);
            if (s.c <= 96) html += label(bx, y(s.c) - 14, String(s.c), gold);
          }
        }
      }
      if (!s.on) html += label(cx, freq ? u + 7 : y(50), '×', '#ffada7');
    }
  }
  svg.innerHTML = html;
  svg.onclick = (e) => {
    const pos = (e.clientX - svg.getBoundingClientRect().left - l) / (r - l);
    select(
      curve
        ? Math.round(Math.min(1, Math.max(0, pos)) * 60) - 60
        : Math.min(size - 1, Math.max(0, Math.floor(pos * size))),
    );
  };
}
