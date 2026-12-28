// Original generative prints. Run with Node 24 and Sharp, no external images.
import sharp from 'sharp';
import { collection, colors } from '../src/museum/catalog.ts';
import { random } from '../src/lib/studio/core.ts';
const { PI, cos, sin, exp, pow, floor } = Math,
  T = 2 * PI;
const rng = random(287);
async function print(index) {
  const hero = index < 0;
  const w = hero ? 1680 : 720,
    h = hero ? 1420 : 460,
    n = w * h;
  const canvas = new Float32Array(n * 3);
  const rgb = hero
    ? [0.32, 0.86, 1]
    : colors[collection[index].h]
        .slice(1)
        .match(/../g)
        .map((s) => parseInt(s, 16) / 255);
  function dot(x, y, a, t) {
    const i = (floor(y) * w + floor(x)) * 3;
    if (x < 1 || x > w - 2 || y < 1 || y > h - 2) return;
    for (let k = 0; k < 3; k++) canvas[i + k] += a * (rgb[k] * (1 - t) + [1, 0.54, 0.26][k] * t);
  }
  // Logarithmic spiral swept by rings. Ridges are amplitude harmonics
  // around the tube, with a progressive twist along the shell.
  if (hero) {
    for (let j = 0; j < 2250; j++) {
      const u = j / 2250,
        s = u * 17 - 17,
        an = s + 0.88,
        r = 515 * exp(s * 0.181);
      const g = 0.52 + 0.015 * cos(52 * s) + 0.008 * sin(104 * s);
      for (let l = 0; l < 2150; l++) {
        let v = (T * (l + rng() * 0.35)) / 2150;
        const radius = r * (1 + g * cos(v) + 0.023 * cos(13 * v + 3 * s));
        const z = r * g * sin(v);
        let x = radius * cos(an),
          y = radius * sin(an);
        const a = 0.018 + 0.2 * pow(cos(26 * s), 18) + 0.28 * pow(cos(v * 42 + s * 6), 32);
        const value =
          (0.01 + 2.15 * pow(r / 515, 1.55)) * a * (0.25 + rng() ** 2) * (1.3 + 0.95 * cos(v - 0.65));
        const amber = 0.5 + 0.48 * cos(v - 0.2 + s * 0.62);
        const X = 804 + x * 1.02 - z * 0.27,
          Y = 675 + y * 0.947 + z * 0.42;
        dot(X, Y, value, amber);
        if (rng() < 0.035) {
          const scatter = 85 * pow(rng(), 5);
          dot(X + scatter * (rng() - 0.5), Y + scatter * (rng() - 0.5), rng() ** 4 * 0.8, amber);
        }
      }
    }
  } else {
    const k = index % 6,
      spin = index * 0.75;
    for (let j = 0; j < 330; j++) {
      const u = j / 330,
        b = (u - 0.5) * 2;
      for (let i = 0; i < 1900; i++) {
        const v = (i + rng() * 0.8) / 1900,
          t = T * v;
        let x, y, r, a;
        switch (k) {
          case 0:
            a = t * (2 + Math.floor(index / 6)) + u * 1.8;
            r = 0.56 + 0.14 * cos(3 * a + spin) + 0.13 * b;
            x = r * cos(a);
            y = 0.3 * r * sin(a) + 0.65 * (v * 2 - 1);
            break;
          case 1:
            r = 0.7 + 0.23 * cos(t * (2 + floor(index / 6)) + b * 3);
            x = r * cos(t + 0.38 * b);
            y = r * sin(t + 0.38 * b);
            break;
          case 2:
            x = 0.89 * cos(t * 2 + 0.7 * b);
            y = 0.66 * sin(t * (3 + floor(index / 6)) + 0.5 * b);
            break;
          case 3:
            x = 2.32 * v - 1.16;
            y = 0.7 * sin((4 + index * 0.4) * t + 3 * u) * exp(-x * x * 2) + 0.18 * b + 0.14 * sin(t + spin);
            break;
          case 4:
            a = t + b * 0.5;
            r = 0.58 + 0.27 * cos(t * (3 + floor(index / 6)) + b * 2.6);
            x = r * cos(a);
            y = 0.92 * r * sin(a);
            break;
          case 5:
            a = t + 2 * b;
            r = 0.32 + 0.24 * cos(t * 3 + spin) + 0.14 * b;
            x = 0.57 * cos(2 * T * u) + r * cos(a);
            y = 0.49 * sin(2 * T * u) + r * sin(a);
            break;
        }
        const px = w / 2 + 245 * (x * cos(0.22 * spin) - y * sin(0.22 * spin)),
          py = h / 2 + 192 * (y * cos(0.22 * spin) + x * sin(0.22 * spin));
        dot(
          px,
          py,
          (0.035 + 0.3 * pow(cos(u * 47), 20)) * (0.9 + 0.7 * sin(t + spin)),
          0.29 + 0.29 * cos(t * 2 + spin),
        );
        if (rng() < 0.03) dot(px + (rng() - 0.5) * 65, py + (rng() - 0.5) * 65, rng() ** 4 * 0.5, 0.25);
      }
    }
  }
  for (let i = 0; i < n / 65; i++) dot(w * rng(), h * rng(), rng() ** 14 * 0.6, 0.25);
  const raw = { width: w, height: h, channels: 3 };
  const bloom = await sharp(Buffer.from(canvas.map((v) => Math.min(255, 350 * v))), { raw })
    .blur(hero ? 15 : 7)
    .raw()
    .toBuffer();
  const buf = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) {
    const x = (i % w) / w - 0.5,
      y = floor(i / w) / h - 0.5;
    const veil = exp(-8 * (x * x + y * y)),
      grain = rng() * 2;
    for (let k = 0; k < 3; k++) {
      const j = 3 * i + k;
      buf[j] = Math.min(
        255,
        [5, 13, 23][k] + grain + rgb[k] * veil * 20 + 219 * (1 - exp(-1.65 * canvas[j])) + 0.49 * bloom[j],
      );
    }
  }
  const img = sharp(buf, { raw });
  await img
    .webp({ quality: 89 })
    .toFile('public/museum/' + (hero ? 'nautilus' : collection[index].id) + '.webp');
  if (hero) await img.resize(780).webp({ quality: 87 }).toFile('public/museum/portal.webp');
}
for (let i = -1; i < collection.length; i++) await print(i);
