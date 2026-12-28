// Original studies in light for the speech gallery. Node 24 + Sharp.
// Shared density rendering language with museum-art.mjs. No external images.
import sharp from 'sharp';
import { random } from '../src/lib/studio/core.ts';
import { methods } from '../src/museum/speech-dsp.ts';
import {
  worldKeys,
  project,
  aperture,
  prints,
  columns,
  rows,
  segments,
} from '../src/museum/speech-shapes.ts';

const { sin, cos, PI, exp, floor } = Math;
const width = 720,
  height = 460;
const raw = { width, height, channels: 3 };
const color = (s) =>
  s
    .slice(1)
    .match(/../g)
    .map((x) => (parseInt(x, 16) / 255) ** 1.8);
async function paint(key) {
  const rng = random(9708 + [...methods, ...worldKeys].indexOf(key));
  const { layers, ink, light } = prints[key];
  const c = color(ink),
    warm = color(light);
  const energy = new Float32Array(width * height * 3);
  const dot = (x, y, amount, tint) => {
    if (x < 1 || y < 1 || x > width - 2 || y > height - 2) return;
    const i = floor(x),
      j = floor(y),
      a = x - i,
      b = y - j;
    for (let channel = 0; channel < 3; channel++) {
      const value = amount * (c[channel] + tint * (warm[channel] - c[channel]));
      const p = 3 * (j * width + i) + channel;
      energy[p] += value * (1 - a) * (1 - b);
      energy[p + 3] += value * a * (1 - b);
      energy[p + width * 3] += value * (1 - a) * b;
      energy[p + width * 3 + 3] += value * a * b;
    }
  };
  function spark(x, y, weight, tint) {
    dot(x, y, weight, tint);
    for (let j = 1; j <= 6; j++) {
      const glint = (weight * 0.3) / (j * j);
      dot(x - j, y, glint, tint);
      dot(x + j, y, glint, tint);
      dot(x, y - j, glint, tint);
      dot(x, y + j, glint, tint);
    }
  }
  const normal = () => rng() + rng() + rng() + rng() - 2;
  for (let layer = 0; layer < layers; layer++) {
    const n = Math.round(720 / layers);
    for (let j = 0; j < n; j++) {
      const v = (2 * (j + 0.5)) / n - 1;
      for (let i = 0; i < 1700; i++) {
        const u = (i + rng()) / 1700;
        if (!aperture(key, u, v)) continue;
        let [x, y, z] = project(key, u, v, layer);
        const tint = 0.44 + 0.42 * sin(u * 2 * PI + v + 0.75 * layer);
        const rim = Math.abs(v) ** 14;
        const threads = cos(PI * v * (key === 'vocoder' ? 4 : 12)) ** 18;
        let strength = (0.01 + 0.065 * threads + 0.072 * rim) * (0.99 + 0.7 * z);
        if (key === 'mosaic') {
          const xi = ((u * columns) % 1) / 0.87,
            yi = (((v + 1) * rows * 0.5) % 1) / 0.83;
          const edge = Math.min(xi, yi, 1 - xi, 1 - yi);
          const tile = 0.45 + 0.45 * cos(424 * floor(u * columns) + 38 * floor((v + 1) * rows * 0.5));
          strength =
            0.085 * (0.27 + tile) * (0.32 + 0.58 * xi * yi + 1.65 * exp(-edge * 27)) * (1 + 0.35 * z);
        }
        if (key === 'crowd' || key === 'rain') {
          const spray = rng() ** 6;
          x += normal() * spray * 34;
          y -= spray * (key === 'rain' ? 96 : normal() * 65);
          if (rng() < 0.005) spark(x, y, rng() ** 3 * 2, tint);
          strength *= 0.83;
        }
        if (key === 'quilt') strength *= 0.46 + 1.85 * ((u * 10) % 1);
        if (key === 'atomic') {
          const d = rng() ** 4;
          x += normal() * (3 + 44 * d);
          y += normal() * (3 + 44 * d);
          const energy = 0.1 + u * 0.9;
          if (rng() < 0.028) spark(x, y, energy * rng() ** 6 * 2.55, tint);
          strength = energy * (0.001 + 0.034 * threads + 0.028 * rim);
        }
        if (key === 'interrupted') {
          const t = (u * segments) % 1;
          strength = (0.008 + 0.083 * threads + 0.049 * rim) * (0.82 + 0.41 * z) * (0.58 + 1.05 * t);
        }
        if (key === 'vocoder') strength *= 0.78;
        if (key === 'sine')
          strength = (0.008 + 0.105 * threads + 0.056 * rim) * (0.85 + 0.49 * z) * sin(u * PI) ** 0.5;
        if (key === 'reversed') strength = (0.006 + 0.088 * threads + 0.048 * rim) * (0.86 + 0.5 * z);
        dot(x, y, strength * (0.55 + 0.9 * rng()), tint);
        if (rng() < 0.014) {
          const r = 4 + 44 * rng() ** 3;
          dot(x + normal() * r, y + normal() * r, rng() ** 4 * 0.64, tint);
        }
      }
    }
  }
  for (let j = 0; j < 5800; j++) dot(width * rng(), height * rng(), rng() ** 12 * 0.42, 0.15);
  const glow = async (radius) =>
    sharp(Buffer.from(energy.map((v) => Math.min(255, 420 * v))), { raw })
      .blur(radius)
      .raw()
      .toBuffer();
  const bloom = await glow(6),
    haze = await glow(26);
  const buffer = Buffer.alloc(energy.length);
  for (let i = 0; i < width * height; i++) {
    const x = (i % width) / width - 0.5,
      y = floor(i / width) / height - 0.5;
    const veil = exp(-9 * (x * x + y * y)),
      grain = 2 * rng();
    for (let k = 0; k < 3; k++) {
      const index = i * 3 + k;
      buffer[index] = Math.min(
        255,
        [5, 13, 23][k] +
          grain +
          c[k] * veil * 17 +
          229 * (1 - exp(-1.7 * energy[index])) +
          0.48 * bloom[index] +
          0.16 * haze[index],
      );
    }
  }
  await sharp(buffer, { raw })
    .webp({ quality: 88 })
    .toFile('public/museum/' + (world ? 'invisible/' : 'speech-') + key + '.webp');
}
const world = process.argv.includes('--world');
for (const key of world ? worldKeys : methods) await paint(key);
