export const gold = '#ffc87c',
  mint = '#79ead4',
  violet = '#b6a2ff',
  blue = '#8fbeff';
const textColor = '#c6d2e8',
  grid = '#9aaed332';
export type Trace = {
  name: string;
  color: string;
  values: number[];
  dash?: string;
  shade?: number;
  startAt?: number;
  endAt?: number;
  missing?: number[];
  dots?: boolean;
};
type Chart = {
  title: string;
  note: string;
  unit: string;
  xLabel: string;
  x: number[];
  labels?: number[];
  format?: (v: number) => string;
  log?: boolean;
  selected: number;
  y: number[];
  series: Trace[];
  stats: [string, string, string?][];
  choose?: (index: number) => void;
  second?: number;
  window?: [number, number];
  markers?: { index: number; name: string; color: string; below?: boolean }[];
  guides?: { x1: number; y1: number; x2: number; y2: number; color: string; caption?: string }[];
};
const path = (x: number, y: number, u: number, v: number, color = grid, dash = '') =>
  `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color}" stroke-dasharray="${dash}"/>`;
const label = (s: string, x: number, y: number, anchor = 'middle', color = textColor) =>
  `<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}" dominant-baseline="central">${s}</text>`;
const el = (id: string) => document.getElementById(id)!;
export function createChart(svg: SVGSVGElement) {
  let chart: Chart;
  function draw() {
    if (!chart || !svg.clientWidth) return;
    const { x, y, series, selected, log, format = String, labels = x } = chart;
    const w = svg.clientWidth,
      h = svg.clientHeight,
      small = w < 460;
    const left = small ? 28 : 38,
      right = w - (small ? 17 : 24),
      top = 28,
      bottom = h - 38;
    const scale = log ? Math.log2 : (v: number) => v;
    const X = (v: number) =>
      left + ((scale(v) - scale(x[0])) / (scale(x[x.length - 1]) - scale(x[0]))) * (right - left);
    const Y = (v: number) => bottom - ((v - y[0]) / (y[y.length - 1] - y[0])) * (bottom - top);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const sparse = x.length <= 8;
    const px = X(x[selected]);
    let html = label(chart.unit, 0, 8, 'start') + label(chart.xLabel, w - 1, 8, 'end');
    if (chart.window) {
      const [from, to] = chart.window.map(X);
      html += `<rect x="${from}" y="${top}" width="${to - from}" height="${bottom - top}" fill="#79ead414"/>`;
    }
    for (const v of y) {
      html += path(left, Y(v), right, Y(v)) + label(String(v), left - 7, Y(v), 'end');
    }
    if (sparse)
      html += `<rect x="${px - (small ? 9 : 15)}" y="${top}" width="${small ? 18 : 30}" height="${bottom - top}" fill="#d6e3ff0c" rx="6"/>`;
    for (const v of labels) {
      html +=
        path(X(v), top, X(v), bottom) +
        label(format(v), X(v), bottom + 19, 'middle', v === x[selected] ? mint : textColor);
    }
    html += path(px, top, px, bottom, '#e2ebff99', '3 4');
    for (const g of chart.guides ?? []) {
      const start = X(g.x1),
        end = X(g.x2),
        at = Y(g.y1);
      html += path(start, at, end, Y(g.y2), g.color, '5 3');
      if (g.caption) {
        html += path(start, at - 5, start, at + 5, g.color) + path(end, at - 5, end, at + 5, g.color);
        html += label(g.caption, (start + end) / 2, at - 10, 'middle', g.color);
      }
    }
    if (chart.second !== undefined) {
      const q = X(x[chart.second]);
      html += path(q, top, q, bottom, '#e2ebff99', '3 4');
      html += label(px === q ? 'P/Q' : 'P', px, bottom - 10);
      if (px !== q) html += label('Q', q, bottom - 10);
    }
    for (const s of series) {
      const points = (offset = 0) =>
        x.map((v, i) => X(v).toFixed(2) + ',' + Y(s.values[i] + offset).toFixed(2));
      if (s.shade) {
        html += `<polygon points="${[...points(s.shade), ...points(-s.shade).reverse()].join(' ')}" fill="${s.color}" fill-opacity=".13"/>`;
      }
      const coordinates = points();
      const segments: string[][] = [[]];
      for (let i = s.startAt ?? 0; i < (s.endAt ?? x.length); i++) {
        if (s.missing?.includes(i)) segments.push([]);
        else segments[segments.length - 1].push(coordinates[i]);
      }
      for (const segment of segments) {
        if (segment.length > 1)
          html += `<polyline points="${segment.join(' ')}" fill="none" stroke="${s.color}" stroke-width="${s.dash ? 1.8 : 2.6}" stroke-dasharray="${s.dash || ''}" stroke-linejoin="round"/>`;
      }
      x.forEach((v, i) => {
        if (i < (s.startAt ?? 0) || i >= (s.endAt ?? x.length) || s.missing?.includes(i)) return;
        if (!sparse && !s.dots && i !== selected && i !== chart.second) return;
        const cx = X(v),
          cy = Y(s.values[i]);
        if (i === selected)
          html += `<circle cx="${cx}" cy="${cy}" r="9" fill="${s.color}" fill-opacity=".17"/>`;
        if (s.shade) html += `<rect x="${cx - 3}" y="${cy - 3}" width="6" height="6" fill="${s.color}"/>`;
        else
          html += `<circle cx="${cx}" cy="${cy}" r="${i === selected ? 5 : 3.3}" stroke="${s.color}" stroke-width="1.7" fill="${s.dash ? '#151e36' : s.color}"/>`;
      });
    }
    for (const marker of chart.markers ?? []) {
      const cx = X(x[marker.index]), cy = Y(series[0].values[marker.index]);
      const offset = marker.below && cy < bottom - 20 ? 1 : cy < top + 18 ? 1 : -1;
      const labelX = Math.max(left + 10, Math.min(right - 10, cx));
      html += path(cx, cy, labelX, cy + 12 * offset, marker.color);
      html += `<circle cx="${cx}" cy="${cy}" r="4" fill="#151e36" stroke="${marker.color}" stroke-width="2"/>`;
      html += label(marker.name, labelX, cy + 21 * offset, 'middle', marker.color);
    }
    svg.innerHTML = html;
    svg.style.cursor = chart.choose ? 'crosshair' : 'default';
    svg.onclick = chart.choose
      ? (e) => {
          const at = e.clientX - svg.getBoundingClientRect().left;
          const nearest = x.reduce(
            (best, v, i) => (Math.abs(X(v) - at) < Math.abs(X(x[best]) - at) ? i : best),
            0,
          );
          chart.choose?.(nearest);
        }
      : null;
  }
  new ResizeObserver(draw).observe(svg);
  return (next: Chart) => {
    chart = next;
    el('plot-title').textContent = next.title;
    el('plot-note').textContent = next.note;
    el('plot-description').textContent = next.stats.map(([name, value]) => name + ' ' + value).join('，');
    el('legend').innerHTML = next.series
      .map(
        (s) =>
          `<span><i style="border-color:${s.color};border-top-style:${s.dash ? 'dashed' : 'solid'}"></i>${s.name}</span>`,
      )
      .join('');
    el('readings').innerHTML = next.stats
      .map(
        ([name, value, color]) => `<span>${name}<b style="color:${color || '#eaf1ff'}">${value}</b></span>`,
      )
      .join('');
    draw();
  };
}
