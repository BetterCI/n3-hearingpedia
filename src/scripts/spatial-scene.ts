import { direction, directions, names, deg, wrap, type Route } from '../lib/spatial-hearing.ts';
import { clamp } from '../lib/studio/core.ts';

export interface Scene {
  az: number;
  yaw: number;
  elevation: number;
  distance: number;
  top: boolean;
  masker: boolean;
  playing: boolean;
  time: number;
  blind?: boolean;
  answer?: number;
  truth?: number;
}
const mint = '#63f1d0',
  orange = '#ffb675',
  blue = '#b7c6ff',
  pale = '#d7e5ff';
export function geometry(width: number, height: number, s: Scene) {
  const top = s.top || s.blind,
    pitch = top ? 1 : 0.52,
    rise = top ? 0 : Math.sqrt(1 - pitch * pitch);
  const extent = Math.abs(Math.sin(deg * s.elevation) * rise) + Math.cos(deg * s.elevation) * pitch;
  const r = Math.min((width - 70) / 2, (height - 62) / 2 / Math.max(pitch, extent));
  const x = width / 2,
    y = height / 2;
  function point(az: number, d = 3, el = 0) {
    const [right, up, z] = direction(az, el, (d * r) / 3);
    return { x: x + right, y: y + z * pitch - up * rise };
  }
  // Invert the ground plane. When elevated, drag the foot of the vertical guide.
  function locate(px: number, py: number) {
    const dx = px - x,
      dy = (y - py) / pitch;
    return {
      az: wrap(Math.round(Math.atan2(dx, dy) / deg)),
      distance: clamp(Math.round((Math.hypot(dx, dy) * 30) / (r * Math.cos(s.elevation * deg))) / 10, 1, 3),
    };
  }
  return { x, y, pitch, r, point, locate };
}

function surface(canvas: HTMLCanvasElement) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    dpr = Math.min(devicePixelRatio || 1, 2);
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const g = canvas.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  function line(x: number, y: number, toX: number, toY: number, c: string, size = 1) {
    g.beginPath();
    g.strokeStyle = c;
    g.lineWidth = size;
    g.moveTo(x, y);
    g.lineTo(toX, toY);
    g.stroke();
  }
  function label(x: number, y: number, str: string, c = pale, size = 12, bold = false) {
    g.fillStyle = c;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = (bold ? '600 ' : '') + size + 'px system-ui, sans-serif';
    g.fillText(str, x, y);
  }
  function ellipse(
    x: number,
    y: number,
    rx: number,
    ry: number,
    c: string | CanvasGradient,
    stroke = false,
    width = 1,
  ) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (stroke) {
      g.strokeStyle = c;
      g.lineWidth = width;
      g.stroke();
    } else {
      g.fillStyle = c;
      g.fill();
    }
  }
  function ball(x: number, y: number, r: number, light: string, mid: string, shade: string) {
    const gradient = g.createRadialGradient(x - r * 0.3, y - r * 0.45, 0, x, y, r);
    gradient.addColorStop(0, light);
    gradient.addColorStop(0.5, mid);
    gradient.addColorStop(1, shade);
    ellipse(x, y, r, r, gradient);
  }
  return { w, h, g, line, label, ellipse, ball };
}

export function draw(canvas: HTMLCanvasElement, s: Scene) {
  const env = surface(canvas);
  if (!env) return;
  const { w, h, g, line, label, ellipse, ball } = env;
  const { x, y, pitch, r, point } = geometry(w, h, s);
  const small = w < 435,
    head = clamp(r * 0.118, 14, 29);
  const wave = (s.time * 1.75) % 1;
  // Project radial distance rings, heading cone and azimuth ticks into the same plane.
  for (let i = 0; i < 24; i++) {
    const p = point(i * 15);
    line(x, y, p.x, p.y, i % 6 ? '#ffffff16' : '#b0cbff54');
  }
  for (let i = 1; i <= 6; i++) {
    const a = (r * i) / 6;
    ellipse(x, y, a, a * pitch, i === 6 ? '#7ea3d486' : i % 2 ? '#d7ebff10' : '#aacaff38', true);
  }
  for (let i = 0; i < 72; i++) {
    const a = point(i * 5, i % 3 ? 2.96 : 2.9),
      b = point(i * 5);
    line(a.x, a.y, b.x, b.y, i % 3 ? '#b4cdfc45' : '#cbe0ff99', 1.3);
  }
  if (!s.blind) {
    const beam = g.createLinearGradient(x, y, point(s.yaw).x, point(s.yaw).y);
    beam.addColorStop(0, '#a4baff4a');
    beam.addColorStop(1, '#90afff04');
    g.beginPath();
    g.moveTo(x, y);
    for (let a = -25; a <= 25; a++) {
      const p = point(s.yaw + a);
      g.lineTo(p.x, p.y);
    }
    g.closePath();
    g.fillStyle = beam;
    g.fill();
    const f = point(s.yaw);
    g.setLineDash([4, 5]);
    line(x, y, f.x, f.y, '#c1cdff87', 1.5);
    g.setLineDash([]);
  }
  for (let i = 0; i < 8; i++) {
    const az = directions[i],
      p = point(az);
    const offset = s.blind ? 23 : i % 2 === 0 ? 20 : 14;
    const tx = p.x + Math.sin(az * deg) * offset,
      ty = p.y - Math.cos(az * deg) * offset;
    const selected = s.blind && s.answer === az;
    if (s.blind) {
      ellipse(p.x, p.y, 8, 8, selected ? blue : '#243f64');
      ellipse(p.x, p.y, 8, 8, selected ? 'white' : '#a6bce1', true, 1.5);
    }
    if (!(i % 2 && small && !s.blind))
      label(
        tx,
        ty,
        s.blind ? names[i] : i % 2 ? az + '°' : names[i].slice(-1),
        i % 2 ? '#a0b5d5' : pale,
        small ? 11 : 12,
        true,
      );
  }
  if (!s.blind && !s.masker && !small)
    for (let i = 1; i < 3; i++) label(x - (r * i) / 3, y + 13, i + ' m', '#94aed0', 10);

  function source(az: number, d: number, el: number, color: string, ringOnly = false) {
    const p = point(az, d, el),
      foot = point(az, d * Math.cos(el * deg));
    if (el !== 0 && pitch < 1) {
      g.setLineDash([4, 4]);
      line(foot.x, foot.y, p.x, p.y, color + 'b0');
      g.setLineDash([]);
      ellipse(foot.x, foot.y, 6, 3, color, true, 1.5);
    }
    line(x, y, foot.x, foot.y, color + 'b0', 1.6);
    const size = small ? 8 : 11;
    const halo = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 36);
    halo.addColorStop(0, color + '60');
    halo.addColorStop(1, color + '00');
    ellipse(p.x, p.y, 36, 36, halo);
    if (!ringOnly)
      ball(
        p.x,
        p.y,
        size,
        '#ffffff',
        color,
        color === orange ? '#d77a34' : color === blue ? '#7163bf' : '#20a998',
      );
    ellipse(p.x, p.y, size + 5, size + 5, color, true, 1.2);
    const radius = size + 10 + (s.playing ? wave * 15 : 1);
    g.globalAlpha = s.playing ? 1 - wave : 0.4;
    ellipse(p.x, p.y, radius, radius, color, true, 1.2);
    g.globalAlpha = 1;
  }
  if (!s.blind) {
    // The masking lesson has two fixed unit-distance sources. Zoom in for small screens.
    const radius = s.masker ? 2.35 : s.distance;
    if (s.masker) source(0, radius, 0, mint);
    source(s.az, radius, s.elevation, s.masker ? orange : mint, s.masker && s.az === 0);
  } else {
    if (s.answer !== undefined) source(s.answer, 2.55, 0, blue);
    if (s.truth !== undefined) source(s.truth, 2.12, 0, mint);
  }
  // Headphones and nose rotate with the listener, independent of the camera tilt.
  const cp = Math.cos(s.yaw * deg),
    sp = Math.sin(s.yaw * deg);
  ellipse(x, y + head * 0.6, head * 1.45, head * 0.56, '#05122675');
  g.save();
  g.translate(x, y);
  g.scale(1, pitch);
  g.rotate(s.yaw * deg);
  g.fillStyle = '#dae8ff';
  g.beginPath();
  g.moveTo(-head * 0.3, -head * 1.16);
  g.lineTo(0, -head * (pitch === 1 ? 1.9 : 2.65));
  g.lineTo(head * 0.3, -head * 1.16);
  g.fill();
  g.restore();
  ball(x, y, head, '#fcffff', '#bfcdea', '#637baf');
  for (const i of [-1, 1]) {
    const ex = x + cp * i * head,
      ey = y + sp * i * head * pitch;
    g.save();
    g.translate(ex, ey);
    g.rotate(Math.atan2(sp * pitch, cp));
    ellipse(0, 0, head * 0.27, head * 0.54, '#17243c');
    ellipse(i * head * 0.12, 0, head * 0.18, head * 0.42, i === 1 ? '#ffa990' : '#89cfff');
    g.restore();
  }
  g.beginPath();
  g.moveTo(x - cp * head, y - sp * head * pitch);
  g.quadraticCurveTo(
    x + sp * head * 0.33,
    y - head * 0.85 - cp * head * 0.33,
    x + cp * head,
    y + sp * head * pitch,
  );
  g.lineWidth = head * 0.18;
  g.strokeStyle = '#344977';
  g.stroke();
}

export function drawBands(canvas: HTMLCanvasElement, cutoff: number, route: Route) {
  const env = surface(canvas);
  if (!env) return;
  const { g, w, h, label, line } = env;
  const x = (f: number) => 38 + ((w - 64) * Math.log(f / 100)) / Math.log(80);
  const parts = {
    low: ['低频', '静音'],
    high: ['静音', '高频'],
    split: ['低频', '高频'],
    swap: ['高频', '低频'],
    full: ['全频', '全频'],
  }[route];
  const split = x(cutoff);
  for (const f of [100, 250, 500, 1000, 2000, 4000, 8000]) {
    line(x(f), h * 0.16, x(f), h * 0.82, '#bdd7fd33');
    label(x(f), h * 0.87, f >= 1000 ? f / 1000 + 'k' : String(f), '#c7d6ef', 11);
  }
  label(w / 2, h * 0.95, '频率 / Hz', '#bfd3f1');
  parts.forEach((part, i) => {
    const cy = h * (0.32 + 0.32 * i),
      color = i ? orange : mint;
    label(18, cy, i ? '右' : '左');
    const from = part === '高频' ? split : x(100),
      to = part === '低频' ? split : x(8000);
    if (part !== '静音') {
      g.fillStyle = color + '2b';
      g.fillRect(from, cy - 35, to - from, 70);
      line(from, cy - 35, to, cy - 35, color, 2);
    }
    label((from + to) / 2, cy, part, color, 14, true);
  });
  g.setLineDash([3, 4]);
  line(split, h * 0.12, split, h * 0.82, blue);
  g.setLineDash([]);
  label(split, h * 0.08, cutoff + ' Hz', blue, 13, true);
}
