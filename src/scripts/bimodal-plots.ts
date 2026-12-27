import { routes, bins, cols, type Scene } from '../lib/bimodal-audio.ts';
import {
  channels,
  earSnrs,
  paths,
  signed,
  summary,
  rows,
  type Path,
  type Settings,
  type Run,
  type Lesson,
} from '../lib/bimodal-ci.ts';
import { element, table } from './research-plot.ts';

const colors = ['#77f1d3', '#ffbe8e'],
  muted = '#bacce6',
  grid = '#ffffff20';
const power = (v: number) => 10 ** (v / 20);
export function angleAt(x: number, y: number, w: number, h: number) {
  return Math.round((Math.atan2(x - w / 2, Math.max(0, h - 62 - y)) * 36) / Math.PI) * 5;
}
function plot(canvas: HTMLCanvasElement) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    scale = devicePixelRatio || 1;
  canvas.width = w * scale;
  canvas.height = h * scale;
  const g = canvas.getContext('2d')!;
  g.scale(scale, scale);
  function text(s: string, x: number, y: number, c = muted, align: CanvasTextAlign = 'center', bold = false) {
    g.font = (bold ? '600 14px' : '12px') + ' system-ui';
    g.fillStyle = c;
    g.textAlign = align;
    g.fillText(s, x, y);
  }
  function line(x: number, y: number, r: number, b: number, color = grid, width = 1) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(r, b);
    g.stroke();
  }
  function circle(x: number, y: number, r: number, color: string) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  return { g, w, h, text, line, circle };
}
type Plot = ReturnType<typeof plot>;
export const pad = 34;
function spectrum({ g, w, h, text, line }: Plot, scene: Scene, path: Path, cutoff: number, zoom: boolean) {
  const width = w - pad - 3;
  const paint = document.createElement('canvas');
  paint.width = cols;
  paint.height = bins;
  const pixel = paint.getContext('2d')!;
  const palettes = [
    [106, 255, 217],
    [255, 181, 120],
  ];
  routes[path].forEach((key, i) => {
    const top = (i * (h - 18)) / 2 + 22,
      height = (h - 18) / 2 - 29;
    text((i ? '右耳' : '左耳') + ' · ' + paths[path][i + 1], pad, top - 7, colors[i], 'left', true);
    g.fillStyle = '#0b162a';
    g.fillRect(pad, top, width, height);
    if (key && scene.images) {
      const values = scene.images[key],
        img = pixel.createImageData(cols, bins);
      for (let k = 0; k < bins; k++)
        for (let j = 0; j < cols; j++) {
          const idx = 4 * ((bins - 1 - k) * cols + j),
            v = (values[k * cols + j] / 255) ** 1.35;
          for (let c = 0; c < 3; c++) img.data[idx + c] = [12, 23, 45][c] + palettes[i][c] * v;
          img.data[idx + 3] = 255;
        }
      pixel.putImageData(img, 0, 0);
      const count = zoom ? bins / 4 : bins;
      g.drawImage(paint, 0, bins - count, cols, count, pad, top, width, height);
    } else if (!key) text('此侧静音', pad + width / 2, top + height / 2 + 4);
    for (let j = 0; j <= 2; j++) {
      const y = top + (height * j) / 2;
      line(pad, y, w - 3, y);
      text((zoom ? ['2k', '1k', '0'] : ['8k', '4k', '0'])[j], pad - 7, y + 4, muted, 'right');
    }
    for (let j = 0; j <= 3; j++) {
      const x = pad + (width * j) / 3.772;
      line(x, top, x, top + height);
      if (i) text(j + ' s', x, h - 1);
    }
    if (key === 'haR' && zoom) {
      const y = top + height * (1 - cutoff / 2000);
      g.setLineDash([5, 4]);
      line(pad, y, w - 3, y, '#ffd29c', 1.4);
      g.setLineDash([]);
      text('低通 ' + cutoff + ' Hz', w - 4, top - 7, colors[1], 'right');
    }
  });
}
export function bandAt(x: number, w: number, count: number) {
  const hz = 120 * (7500 / 120) ** ((x - 8) / (w - 16));
  return Math.min(count - 1, Math.max(0, Math.floor((count * Math.log(hz / 200)) / Math.log(25))));
}
function mapping({ g, w, h, text, line }: Plot, p: Settings, focus: number) {
  const list = channels(p),
    x = (f: number) => 8 + ((w - 16) * Math.log(f / 120)) / Math.log(7500 / 120);
  const top = 41,
    bottom = h - 78,
    b = list[focus];
  for (const f of [200, 500, 1000, 2000, 5000]) {
    line(x(f), top - 13, x(f), bottom + 39);
    text(f >= 1000 ? f / 1000 + 'k' : String(f), x(f), top - 18);
  }
  for (const i of [...list.keys()].filter((k) => k !== focus).concat(focus)) {
    const v = list[i],
      on = focus === i;
    const a = x(v.lo),
      b = x(v.hi),
      c = x(v.loR),
      d = x(v.hiR);
    g.fillStyle = on ? '#ccbeff68' : i % 2 ? '#a6ace014' : '#a6ace025';
    g.beginPath();
    g.moveTo(a + 1, top + 31);
    g.lineTo(b, top + 31);
    g.lineTo(d, bottom);
    g.lineTo(c + 1, bottom);
    g.fill();
    for (const [j, y, start, end] of [
      [0, top, a, b],
      [1, bottom, c, d],
    ]) {
      g.fillStyle = colors[j] + (on ? '' : '50');
      g.fillRect(start + 1, y, end - start - 2, 31);
      if (end - start > 20 || on) text(String(i + 1), 0.5 * (start + end), y + 20, on ? '#15253e' : '#edfbff');
    }
  }
  text('左 CI · ' + Math.round(b.left) + ' Hz', 8, top + 55, colors[0], 'left', true);
  text('右 CI · ' + Math.round(b.right) + ' Hz', w - 8, bottom - 13, colors[1], 'right', true);
  text(
    '第 ' + (focus + 1) + ' 带   ·   ' + Math.round(b.left) + ' → ' + Math.round(b.right) + ' Hz',
    w / 2,
    h - 12,
    'white',
    'center',
    true,
  );
}
function timing({ g, w, h, text, line }: Plot, p: Settings) {
  const x = (n: number) => 16 + ((w - 32) * n) / 24;
  for (let i = 0; i <= 24; i += 4) {
    line(x(i), 26, x(i), h - 33);
    text(String(i), x(i), h - 14);
  }
  text('附加延迟 / ms', 16, 15, muted, 'left');
  for (let i = 0; i < 2; i++) {
    const lag = Math.max(0, i ? p.delay : -p.delay),
      gain = Math.min(0, i ? p.balance : -p.balance);
    const y = 32 + ((i + 0.55) * (h - 72)) / 2;
    const c = colors[i];
    text((i ? '右耳' : '左耳') + '   ' + lag + ' ms   ·   ' + gain + ' dB', 16, y - 22, c, 'left', true);
    line(x(0), y, x(24), y, '#eef7ff50');
    const r = x(lag);
    line(r, y - 17, r, y + 18, c, 2);
    g.fillStyle = c + 'bd';
    for (let n = 0; n < 3; n++) {
      const left = x(lag + 4 * n),
        width = x(2.6) - x(0),
        height = 16 * power(gain);
      g.fillRect(left, y - height, width, 2 * height);
    }
  }
}
function head({ w, h, text, g, line, circle }: Plot, p: Settings) {
  const cx = w / 2,
    cy = h - 62,
    r = Math.min(w * 0.405, h - 106),
    a = (p.angle * Math.PI) / 180;
  for (const f of [0.5, 0.75, 1]) {
    g.strokeStyle = f === 1 ? '#91acce85' : grid;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(cx, cy, r * f, Math.PI, 2 * Math.PI);
    g.stroke();
  }
  for (let i = -90; i <= 90; i += 30) {
    const angle = (i * Math.PI) / 180;
    line(cx, cy, cx + r * Math.sin(angle), cy - r * Math.cos(angle));
  }
  const sx = cx + Math.sin(a) * r,
    sy = cy - Math.cos(a) * r;
  line(cx, cy, cx, cy - r, colors[0], 2);
  circle(cx, cy - r, 7, colors[0]);
  text('语音 0°', cx, cy - r - 16, colors[0]);
  line(cx, cy, sx, sy, colors[1], 2);
  circle(sx, sy, 17, '#ffbe8e35');
  circle(sx, sy, 9, colors[1]);
  const right = p.angle >= 0;
  text('噪声 ' + signed(p.angle) + '°', sx + (right ? -16 : 16), sy + 20, colors[1], right ? 'right' : 'left');
  circle(cx, cy, 28, '#9fb8de');
  circle(cx, cy, 25, '#51688b');
  circle(cx, cy - 26, 4, '#dce9f9');
  for (const dir of [-1, 1]) {
    circle(cx + dir * 27, cy, 7, '#e1edfb');
    circle(cx + dir * 27, cy, 4, '#839ec8');
  }
  earSnrs(p).forEach((v, i) => {
    text(
      (i ? '右耳 ' : '左耳 ') + (v === null ? '安静' : v.toFixed(1) + ' dB'),
      i ? w - 4 : 4,
      h - 11,
      '#eff5ff',
      i ? 'right' : 'left',
      true,
    );
  });
}
export function draw(
  canvas: HTMLCanvasElement,
  view: Lesson,
  p: Settings,
  path: Path,
  scene: Scene | undefined,
  focus: number,
  zoom: boolean,
) {
  const area = plot(canvas);
  if (view === 'mapping') mapping(area, p, focus);
  else if (view === 'timing') timing(area, p);
  else if (view === 'shadow') head(area, p);
  else if (scene) spectrum(area, scene, path, p.cutoff, zoom);
  else area.text('正在准备双耳频谱…', area.w / 2, area.h / 2);
}

const percent = (v: number | null) => (v === null ? '—' : v.toFixed(1) + '%');
export function report(host: HTMLElement, run: Run) {
  const groups = summary(run);
  const card = element(host, 'div', '', 'bc-bars');
  element(card, 'h3', '逐字正确率');
  for (const g of groups) {
    const row = element(card, 'div', '', 'bc-bar');
    element(row, 'span', paths[g.path][0]);
    const bar = element(element(row, 'div'), 'i');
    bar.style.width = (g.rate ?? 0) + '%';
    bar.dataset.route = g.path;
    element(row, 'b', percent(g.rate));
  }
  const note = element(host, 'div', '', 'as-note');
  element(note, 'h3', '相对单侧 CI');
  const deltas = groups
    .filter((g) => g.difference !== null)
    .map((g) => paths[g.path][0] + ' ' + (g.difference! > 0 ? '+' : '') + g.difference!.toFixed(1) + ' 个百分点');
  element(note, 'span', deltas.join('，') || '等待单侧 CI 和其他条件均有记录。');
  table(host, [
    ['条件', '已答组数', '听对数字', '逐字正确率', '整组全对', '整组正确率'],
    ...groups.map((g) => [
      paths[g.path][0],
      g.n,
      g.words + ' / ' + 3 * g.n,
      percent(g.rate),
      g.full,
      percent(g.groupRate),
    ]),
  ]);
  element(
    host,
    'p',
    run.source === 'demo'
      ? '各条件设定的单字正确概率都是 75%。这里的分差来自随机抽样，可换种子再试。'
      : '这只是本轮在当前耳机和模拟参数下的差值。数字难度、练习和随机波动都可能改变结果。',
  );
  const detail = element(host, 'details');
  element(detail, 'summary', '查看逐组答案');
  table(detail, [
    ['组', '条件', '目标', '回答', '听对个数'],
    ...rows(run).map((r, i) => [i + 1, paths[r.path][0], r.target, r.answer, r.hits]),
  ]);
}
