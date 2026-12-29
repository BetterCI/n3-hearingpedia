// Static, silent fallback pairs from the same meshes, material and camera as the live view.
import { createRequire, stripTypeScriptTypes } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { models } from '../src/lib/history-instruments/models.ts';
const { chromium } = createRequire(import.meta.url)('playwright');
const dest = 'public/history/models/',
  log = 'artifacts/hearing-history/models/';
for (const dir of [dest, log]) await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.HISTORY_CHROME || undefined,
});
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e));
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text());
  });
  await page.route('**/*', async (route) => {
    const name = new URL(route.request().url()).pathname.slice(1);
    if (!name)
      return route.fulfill({
        contentType: 'text/html',
        body: '<script type=importmap>{"imports":{"three":"/three.module.js","three/addons/":"/addons/"}}</script><canvas></canvas>',
      });
    const ts = name.endsWith('.ts');
    if (!/^(?:[\w./-]+)\.(js|ts)$/.test(name) || name.includes('..')) return route.abort();
    const path = ts
      ? 'src/lib/history-instruments/' + name
      : 'node_modules/three/' +
        (name.startsWith('addons/') ? name.replace('addons/', 'examples/jsm/') : 'build/' + name);
    const src = await readFile(path, 'utf8');
    return route.fulfill({ contentType: 'text/javascript', body: ts ? stripTypeScriptTypes(src) : src });
  });
  await page.goto('http://127.0.0.1:4353/');
  await page.evaluate(async () => {
    const { viewer } = await import('/viewer.ts');
    window.models = (await import('/models.ts')).models;
    window.v = viewer(document.querySelector('canvas'));
    window.v.resize(832, 624);
  });
  for (const m of models) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(String(m.no))) continue;
    const pair = await page.evaluate((key) => {
      const m = window.models.find((x) => x.key === key);
      window.v.load(m);
      return [false, true].map((open) => {
        window.v.draw(open ? m.other : m.start, 0, open);
        return document.querySelector('canvas').toDataURL().split(',')[1];
      });
    }, m.key);
    for (const [i, data] of pair.entries()) {
      const png = Buffer.from(data, 'base64');
      const stats = await sharp(png).stats();
      if (stats.channels[3].mean < 1) throw Error('Empty object ' + m.key);
      await sharp(png)
        .webp({ quality: 89, alphaQuality: 93 })
        .toFile(dest + m.key + (i ? '-open' : '') + '.webp');
    }
    console.log(m.no, m.key);
  }
  for (const state of ['', '-open']) {
    const panels = await Promise.all(
      models.map(async (m, i) => ({
        input: await sharp(dest + m.key + state + '.webp')
          .resize(220, 165)
          .png()
          .toBuffer(),
        left: (i % 6) * 222,
        top: Math.floor(i / 6) * 167,
      })),
    );
    await sharp({ create: { width: 1332, height: 1670, channels: 3, background: '#ede9dd' } })
      .composite(panels)
      .png()
      .toFile(log + 'contact' + state + '.png');
  }
} finally {
  await browser.close();
}
