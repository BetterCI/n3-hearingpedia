import { frame } from '../lib/studio/dsp.ts';
import { fs, db } from '../lib/studio/core.ts';
import { clip, type Plan } from './settings.ts';
import { orca } from './evidence.ts';
import type { Result } from './models.ts';

type Canvas = HTMLCanvasElement;
const mint = '#9edfc6',
  sand = '#ffda99';
export function wave(el: Canvas, x: Float32Array, scale = 1) {
  const c = el.getContext('2d')!,
    { width: w, height: h } = el;
  c.clearRect(0, 0, w, h);
  c.fillStyle = mint;
  for (let i = 0; i < w; i += 4) {
    let max = 0;
    for (let j = Math.floor((i * x.length) / w); j < ((i + 4) * x.length) / w; j++)
      max = Math.max(max, Math.abs(x[j]));
    const a = Math.min(h * 0.5, max * scale * 1.9 * h);
    c.fillRect(i, h / 2 - a, 2, Math.max(1, a * 2));
  }
}
function heat(el: Canvas, rows: Float32Array[], scale = 1) {
  const c = el.getContext('2d')!,
    { width: w, height: h } = el;
  c.fillStyle = '#051613';
  c.fillRect(0, 0, w, h);
  const palette = Array.from(
    { length: 128 },
    (_, i) =>
      'rgb(' +
      [Math.max(9, i * 3 - 105), Math.min(225, 25 + i * 1.85), Math.min(180, 25 + i * 1.7)].join(',') +
      ')',
  );
  rows.forEach((r, j) => {
    const dx = w / r.length,
      dy = h / rows.length;
    r.forEach((v, i) => {
      c.fillStyle = palette[Math.round(clip((db(v * scale) + 87) * 1.72, 0, 127))];
      c.fillRect(i * dx, h - (j + 1) * dy, Math.ceil(dx), Math.ceil(dy));
    });
  });
}
export function analysis(box: HTMLElement, r: Result, t: (a: string, b: string) => string) {
  const panels = (items: string[]) => {
    const grid = document.createElement('div');
    grid.className = 'plots';
    box.append(grid);
    return items.map((label) => {
      const fig = document.createElement('figure');
      fig.textContent = label;
      fig.insertAdjacentHTML(
        'beforeend',
        '<div class="plot"><canvas width="600" height="172"></canvas><span class="cursor"></span></div>',
      );
      grid.append(fig);
      const el = fig.querySelector('canvas')!;
      el.setAttribute('aria-label', label);
      return el;
    });
  };
  const [input, power, erb, out] = panels([
    t('输入波形', 'Input'),
    t('输入语谱 · 0–8 kHz', 'Input STFT · 0–8 kHz'),
    t('输出 · 32 ERB 频带能量', 'Output · 32 ERB bands'),
    t('输出波形', 'Output'),
  ]);
  wave(input, r.input);
  wave(out, r.ears[0], r.scale);
  const image = Array.from({ length: 128 }, () => new Float32Array(220)),
    energy = image.slice(0, 32).map((a) => a.slice()),
    actual = image.map((a) => a.slice());
  for (let i = 0; i < 220; i++) {
    const off = Math.floor((i * r.input.length) / 220) - 128,
      src = frame(r.input, off, 256).mag,
      output = frame(r.ears[0], off, 256).mag;
    for (let j = 0; j < 128; j++) {
      image[j][i] = src[j] / 64;
      actual[j][i] = (output[j] * r.scale) / 64;
      const k = Math.floor((32 * Math.log1p((0.00437 * j * fs) / 256)) / Math.log1p(0.00437 * 8000));
      energy[k][i] += actual[j][i] ** 2;
    }
  }
  heat(power, image);
  heat(
    erb,
    energy.map((row) => row.map(Math.sqrt)),
  );
  const [spec, right] = panels([
    t('输出语谱 · 0–8 kHz', 'Output STFT · 0–8 kHz'),
    t('右耳输出', 'Right output'),
  ]);
  heat(spec, actual);
  wave(right, r.ears[1], r.scale);
  if (r.trace) {
    const [a, b, d] = panels([
      t('通道包络', 'Channel envelopes'),
      t('选峰 · 电极图示意', 'Peaks · event map'),
      t('脉冲序列 · 前 40 ms 有声段', 'Pulse train · first active 40 ms'),
    ]);
    heat(a, r.trace.envelopes);
    heat(b, r.trace.events);
    const { events, times } = r.trace;
    const start = Math.max(
      0,
      Math.min(
        ...events.map((y) => {
          const j = y.findIndex((v) => v > 0.001);
          return j < 0 ? y.length : j;
        }),
      ) - 1,
    );
    const c = d.getContext('2d')!;
    c.fillStyle = sand;
    times.forEach((row, i) =>
      row.slice(start, start + 20).forEach((at, k) => {
        const amp = events[i][k + start];
        if (at >= 0 && amp > 0)
          c.fillRect(
            ((at - start * 32) / 640) * d.width,
            (1 - i / times.length) * d.height,
            2,
            (-clip((db(amp) + 80) / 70, 0, 1) * d.height) / times.length,
          );
      }),
    );
    d.parentElement!.querySelector('span')!.remove();
    box.insertAdjacentHTML(
      'beforeend',
      '<p>' +
        t('载波中心频率（Hz）', 'Carrier centres (Hz) ') +
        r.trace.centres.map((v) => Math.round(v)).join(' · ') +
        '</p>',
    );
  }
}
export function graph(
  el: Canvas,
  series: number[][],
  ticks: number[],
  bounds = [-10, 100],
  unit = 'dB HL',
  log = false,
) {
  const c = el.getContext('2d')!,
    w = el.width,
    h = el.height;
  c.clearRect(0, 0, w, h);
  const X = (i: number) =>
    76 +
    (w - 122) *
      (log ? Math.log(ticks[i] / ticks[0]) / Math.log(ticks.at(-1)! / ticks[0]) : i / (ticks.length - 1));
  const Y = (v: number) => 52 + ((h - 83) * (v - bounds[0])) / (bounds[1] - bounds[0]);
  c.font = '20px Segoe UI';
  c.fillStyle = mint;
  c.fillText(unit, 5, 24);
  c.fillText('Hz', w - 37, 24);
  c.textAlign = 'center';
  for (let v = bounds[0]; v <= bounds[1]; v += 10) {
    c.fillStyle = '#d6e6df';
    c.fillText('' + v, 31, Y(v) + 6);
    c.fillStyle = '#ffffff22';
    c.fillRect(65, Y(v), w - 105, 1);
  }
  ticks.forEach((v, i) => {
    c.fillStyle = '#ffffff25';
    c.fillRect(X(i), 47, 1, h - 76);
    c.fillStyle = mint;
    if (!log || [0, 1, 3, 5, 8, 11].includes(i)) c.fillText(v >= 1000 ? v / 1000 + 'k' : '' + v, X(i), 42);
  });
  series.forEach((line, j) => {
    c.strokeStyle = [sand, '#7cd5ff', '#ff9385'][j];
    c.lineWidth = 3;
    c.beginPath();
    line.forEach((v, i) => c.lineTo(X(i), Y(v)));
    c.stroke();
    line.forEach((v, i) => {
      const x = X(i),
        y = Y(v);
      c.beginPath();
      if (j === 1) {
        c.moveTo(x - 8, y - 8);
        c.lineTo(x + 8, y + 8);
        c.moveTo(x + 8, y - 8);
        c.lineTo(x - 8, y + 8);
      } else c.arc(x, y, 7, 0, Math.PI * 2);
      c.stroke();
    });
  });
}
export const animalGraph = (el: Canvas) =>
  graph(
    el,
    [orca.map((v) => v[1])],
    orca.map((v) => v[0]),
    [30, 120],
    'dB re 1 μPa',
    true,
  );
export function radar(el: Canvas, p: Plan) {
  const c = el.getContext('2d')!,
    w = el.width;
  c.clearRect(0, 0, w, w);
  c.save();
  c.translate(w / 2, w / 2);
  c.strokeStyle = '#accab53b';
  c.lineWidth = 2;
  for (let i = 1; i <= 4; i++) {
    c.beginPath();
    c.arc(0, 0, i * 65, 0, 2 * Math.PI);
    c.stroke();
  }
  c.font = '22px Segoe UI';
  c.textAlign = 'center';
  c.fillStyle = mint;
  c.fillText('0°', 0, -267);
  c.fillText('180°', 0, 283);
  c.fillText('−90°', -271, 0);
  c.fillText('90°', 272, 0);
  const x = p.x * 16,
    y = -p.z * 16;
  p.tracks.forEach((s, i) => {
    const a = (s.az * Math.PI) / 180,
      d = s.dist * 16 * Math.cos((s.el * Math.PI) / 180),
      dx = d * Math.sin(a),
      dy = -d * Math.cos(a);
    c.strokeStyle = i === p.target ? sand : '#ffffff44';
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(dx, dy);
    c.stroke();
    c.fillStyle = i === p.target ? sand : mint;
    c.beginPath();
    c.arc(dx, dy, 12, 0, 7);
    c.fill();
    c.fillText(String.fromCharCode(65 + i), dx + 14, dy - 14);
  });
  c.translate(x, y);
  c.rotate(((p.lock ? 0 : p.head) * Math.PI) / 180);
  c.fillStyle = 'white';
  c.beginPath();
  c.moveTo(0, -18);
  c.lineTo(-10, 10);
  c.lineTo(10, 10);
  c.fill();
  c.restore();
}

// Oblique projection of the actual source coordinates. The expanding shells
// show geometric propagation at 1/100 speed, not measured wavefronts.
export function field(el: Canvas, p: Plan, time: number, moving: boolean, soloClip: boolean) {
  const c = el.getContext('2d')!,
    w = el.width,
    h = el.height;
  c.fillStyle = '#051510d9';
  c.fillRect(0, 0, w, h);
  const rad = Math.PI / 180,
    yaw = (p.lock ? 0 : p.head) * rad;
  const extent = Math.max(4, Math.abs(p.x) + 2, Math.abs(p.z) + 2, ...p.tracks.map((s) => s.dist + 1));
  const s = w / (3.9 * extent),
    turn = 0.43;
  const point = (x: number, y: number, z: number) => {
    const right = x * Math.cos(turn) - z * Math.sin(turn),
      depth = x * Math.sin(turn) + z * Math.cos(turn);
    const k = s / (1 + depth / (7 * extent));
    return [w * 0.5 + right * k, h * 0.57 - (0.43 * depth + 0.77 * y) * k] as const;
  };
  const line = (a: readonly [number, number], b: readonly [number, number], color: string, size = 1.4) => {
    c.lineWidth = size;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.stroke();
  };
  const dot = (a: readonly [number, number], r: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(...a, r, 0, Math.PI * 2);
    c.fill();
  };
  const step = Math.ceil(extent / 6);
  for (let j = -5; j <= 5; j++) {
    const edge = step * 5,
      color = j ? '#f3efc32b' : '#a8e3ce68';
    line(point(-edge, 0, j * step), point(edge, 0, j * step), color);
    line(point(j * step, 0, -edge), point(j * step, 0, edge), color);
  }
  const listener = point(p.x, 0, p.z);
  line(
    listener,
    point(p.x + Math.sin(yaw) * extent * 0.45, 0, p.z + Math.cos(yaw) * extent * 0.45),
    'white',
    4,
  );
  dot(listener, 16, '#fff');
  const t = p.tracks[p.target],
    speed = p.scene === 'ocean' ? 1500 : 343;
  (soloClip ? [t] : p.tracks).forEach((tr, i) => {
    const a = tr.az * rad,
      e = tr.el * rad,
      x = tr.dist * Math.sin(a) * Math.cos(e),
      z = tr.dist * Math.cos(a) * Math.cos(e),
      y = tr.dist * Math.sin(e);
    const source = point(x, y, z),
      colour = tr === t ? sand : mint;
    line(point(x, 0, z), source, '#ffffffb0', 2);
    line(source, listener, tr === t ? '#ffda99cb' : '#9edfc66f', 3);
    dot(source, 12, colour);
    c.font = 'bold 32px Segoe UI';
    c.fillStyle = colour;
    c.fillText(String.fromCharCode(65 + i), source[0] + 18, source[1] - 14);
    if (tr !== t || tr.mute || !tr.vol || (p.solo >= 0 && p.solo !== i)) return;
    const period = extent * 0.45;
    for (let j = 0; j < 3; j++) {
      const r = ((time * speed * 0.01) % period) + period * j;
      c.beginPath();
      c.strokeStyle = 'rgba(255,221,168,' + 0.56 * (1 - r / (3 * period)) + ')';
      c.lineWidth = 2;
      for (let k = 0; k <= 64; k++) {
        const theta = (Math.PI * k) / 32;
        c.lineTo(...point(x + r * Math.sin(theta), y, z + r * Math.cos(theta)));
      }
      c.stroke();
    }
  });
  c.fillStyle = '#ffedc9';
  c.font = '26px Segoe UI';
  c.fillText(
    '1 : 100   ·   ' +
      speed +
      ' m/s   ·   ' +
      step +
      ' m / ' +
      (document.documentElement.lang === 'en' ? 'grid' : '格'),
    32,
    h - 32,
  );
  if (!moving) c.fillText('Ⅱ', w - 58, h - 32);
}
