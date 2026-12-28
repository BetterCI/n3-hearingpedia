import { fs, rms } from '../lib/studio/core';
import type { Method } from './speech-dsp';
import { prints, aperture, project, columns } from './speech-shapes';

// Paint only on the currently playing print. Time travels along the artwork's
// own curves. Brightness comes from a 40 ms window in the actual output buffer.
export function illuminate(canvas: HTMLCanvasElement, key: Method, signal: Float32Array, time: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const centre = Math.round(time * fs);
  const level = rms(signal.subarray(Math.max(0, centre - fs * 0.02), centre + fs * 0.02));
  const intensity = Math.min(1, Math.sqrt(level * 6));
  const { layers, ink, light } = prints[key];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (intensity < 0.02) return;
  const position = centre / signal.length;
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let k = 0; k < layers; k++) {
    const u = key === 'mosaic' ? (Math.floor(position * columns) + 0.41) / columns : position;
    const [x, y] = project(key, u, 0, k);
    if (aperture(key, u, 0) || key === 'mosaic') {
      const radius = key === 'vocoder' ? 33 : 69;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, light);
      glow.addColorStop(0.23, ink + 'ae');
      glow.addColorStop(1, ink + '00');
      ctx.fillStyle = glow;
      ctx.globalAlpha = intensity * 0.78;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    const lines = key === 'vocoder' ? 4 : key === 'mosaic' ? 13 : 12;
    for (let j = 0; j < lines; j++) {
      const v = -1 + (2 * (j + 0.4)) / lines;
      ctx.beginPath();
      let pen = false;
      for (let l = 0; l <= 28; l++) {
        const t = u + (l - 21) * (key === 'mosaic' ? 0.0013 : 0.003);
        if (t < 0 || t > 1 || !aperture(key, t, v)) {
          pen = false;
          continue;
        }
        const [a, b] = project(key, t, v, k);
        if (key === 'atomic') {
          const r = l % 4 === 0 ? 2.6 : 1.2;
          ctx.moveTo(a + r, b);
          ctx.arc(a, b, r, 0, 2 * Math.PI);
        } else if (pen) ctx.lineTo(a, b);
        else ctx.moveTo(a, b);
        pen = true;
      }
      ctx.globalAlpha = intensity * (j % 3 === 0 ? 0.89 : 0.45);
      ctx.strokeStyle = j % 3 === 0 ? '#fff9e4' : ink;
      ctx.lineWidth = key === 'mosaic' ? 5 : 1.35;
      ctx.stroke();
    }
  }
}
