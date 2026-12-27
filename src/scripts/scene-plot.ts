import { clamp, fs } from '../lib/studio/core';
import type { Stimulus } from '../lib/scene-audio';

const ink = ['#71efcf', '#ffbf8c'];
export function plotScene(canvas: HTMLCanvasElement, scene: Stimulus, solo: number) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  const tones = scene.tones;
  const grouped = tones.length > 0 && tones[0].start === tones[1].start;
  const step = tones.length && !grouped ? tones[1].start : 0;
  const left = tones.length ? 42 : 15,
    right = w - 12,
    top = 15,
    bottom = h - 32;
  const width = right - left;
  const x = (t: number) => left + (width * t) / scene.duration;
  const line = (x0: number, y0: number, x1: number, y1: number, color = '#ffffff1e') => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  const label = (s: string, x: number, y: number, align: CanvasTextAlign = 'center', color = '#b6c5dc') => {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  };
  ctx.font = '11px system-ui,sans-serif';
  const ticks = w > 450 ? 5 : 3;
  for (let i = 0; i <= ticks; i++) {
    const at = (scene.duration * i) / ticks;
    line(x(at), top, x(at), bottom);
    label(
      +at.toFixed(2) + (i === ticks ? ' s' : ''),
      x(at),
      h - 13,
      i === 0 ? 'left' : i === ticks ? 'right' : 'center',
    );
  }
  for (let i = 0; i <= 6; i++)
    line(left, top + (i * (bottom - top)) / 6, right, top + (i * (bottom - top)) / 6, '#c6d2ff12');
  if (tones.length) {
    const span = grouped ? 0 : 12 * Math.log2(tones[1].hz / tones[0].hz);
    const margin = Math.max(2, Math.min(4, (12 - span) / 2));
    const min = grouped ? 100 : tones[0].hz / 2 ** (margin / 12);
    const max = grouped ? 1100 : tones[1].hz * 2 ** (margin / 12);
    const y = (hz: number) =>
      bottom - (bottom - top) * (grouped ? (hz - min) / (max - min) : Math.log(hz / min) / Math.log(max / min));
    label('Hz', left - 9, top - 6, 'right');
    for (const t of tones.slice(0, grouped ? 5 : 2)) {
      line(left, y(t.hz), right, y(t.hz), ink[t.layer] + '26');
      label(String(Math.round(t.hz)), left - 9, y(t.hz), 'right', ink[t.layer]);
    }
    const group = step ? scene.duration / (4 * step) : 0,
      spacing = group ? width / group : 0;
    if (spacing > 28) {
      for (let j = 0; j < Math.floor(group); j += 2) {
        ctx.fillStyle = '#95a9f00b';
        ctx.fillRect(left + j * spacing, top, spacing, bottom - top);
      }
    }
    const height = grouped ? 9 : clamp(spacing * 0.22, 6, 15);
    for (const t of tones) {
      const barWidth = Math.max(1, x(t.end) - x(t.start)),
        cy = y(t.hz);
      ctx.globalAlpha = solo < 0 || solo === t.layer ? 1 : 0.17;
      ctx.fillStyle = ink[t.layer];
      ctx.shadowColor = ink[t.layer] + '66';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.roundRect(x(t.start), cy - height / 2, barWidth, height, Math.min(4, barWidth / 2));
      ctx.fill();
      ctx.shadowBlur = 0;
      if (t.accent) label('+', x(t.start) + barWidth / 2, cy - height / 2 - 10, 'center', '#fff');
    }
    ctx.globalAlpha = 1;
    if (spacing >= 42 && !grouped && span >= 4 && span < 12) {
      // Show the ABA pattern for the first complete group without implying a perceptual answer.
      for (const t of tones.slice(0, 3)) {
        label(
          t.layer ? 'B' : 'A',
          x((t.start + t.end) / 2),
          y(t.hz) + (t.layer ? 19 : -19),
          'center',
          ink[t.layer],
        );
      }
    }
  } else {
    // Draw each layer's actual local peaks. A common scale preserves relative levels.
    const height = (bottom - top) / 2;
    const pixels = Math.floor(width);
    const peaks = scene.layers.map((a) =>
      Array.from({ length: pixels }, (_, i) => {
        let p = 0;
        const offset = Math.floor((i * a.length) / pixels);
        for (let j = offset; j < Math.floor(((i + 1) * a.length) / pixels); j++) p = Math.max(p, Math.abs(a[j]));
        return p;
      }),
    );
    const norm = Math.max(0.001, ...peaks[0], ...peaks[1]);
    for (let k = 0; k < 2; k++) {
      const mid = top + height * (k + 0.5);
      line(left, mid, right, mid, ink[k] + '80');
      ctx.globalAlpha = solo < 0 || solo === k ? 1 : 0.17;
      ctx.fillStyle = ink[k];
      peaks[k].forEach((v, i) => {
        const amt = (height * 0.44 * v) / norm;
        ctx.fillRect(left + i, mid - amt, 1.15, amt * 2);
      });
    }
    ctx.globalAlpha = 1;
  }
  return (seconds: number) => x(clamp(seconds, 0, scene.layers[0].length / fs));
}
