// Exercise the built application. Only the local production preview is required.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { models, fmt, modelPath } from '../src/lib/history-instruments/models.ts';
const { chromium } = createRequire(import.meta.url)('playwright');
const root =
  'http://127.0.0.1:' +
  (process.env.HISTORY_PORT || '4351') +
  (process.env.BASE_PATH || '/n3-hearingpedia').replace(/\/$/, '') +
  '/history/';
const dest = 'artifacts/hearing-history/models/' + (process.env.BASE_PATH ? 'alternate' : 'main');
await mkdir(dest, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.HISTORY_CHROME || undefined,
});
const results = [],
  issues = [];
const desktop = { width: 1440, height: 970 },
  mobile = { width: 390, height: 844 };
try {
  const page = await browser.newPage({ viewport: desktop, reducedMotion: 'reduce' });
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => issues.push([page.url(), e.message]));
  page.on('response', (r) => {
    if (r.status() >= 400) issues.push([r.url(), r.status()]);
  });
  page.on('console', (e) => {
    if (e.type() === 'error') issues.push([page.url(), e.text().slice(0, 180)]);
  });
  const ready = () => page.waitForSelector('[data-render="ready"] canvas:visible');
  const shot = (name) => page.screenshot({ path: dest + '/' + name + '.png' });
  const open = async (m, lang = '') => {
    const res = await page.goto(root + lang + modelPath(m.key) + '/');
    assert.equal(res.status(), 200);
    await ready();
  };
  const btn = (name) => page.locator('[data-act="' + name + '"]');
  const canvas = page.locator('[data-object]');
  const digest = () => canvas.evaluate((c) => c.toDataURL().slice(-4000));
  await page.goto(root + 'workshop/#instruments');
  assert.equal(await page.locator('[data-open-model]').count(), 58);
  await page.locator('[data-open-model]').first().click();
  await ready();
  await shot('siren');
  const before = await digest();
  const r = await canvas.boundingBox();
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 96, y + 47, { steps: 5 });
  await page.mouse.up();
  assert.notEqual(before, await digest());
  await canvas.press('Home');
  await page.mouse.click(x, y + r.height * 0.17);
  assert.equal(await page.locator('[data-part][aria-pressed=true]').count(), 1);
  await btn('compare').click();
  await btn('open').click();
  await btn('cut').click();
  await page.click('#switch');
  await ready();
  assert.equal(await page.locator('#setting').inputValue(), '900');
  assert.equal(await btn('open').getAttribute('aria-pressed'), 'true');
  assert.equal(await btn('cut').getAttribute('aria-pressed'), 'true');
  await btn('reset').click();
  await btn('play').click();
  await page.waitForFunction(() => document.querySelector('#setting').value !== '600');
  await btn('play').click();
  assert.equal(await btn('play').getAttribute('aria-pressed'), 'false');
  await page.goto(root);
  await page.click('#find');
  await page.fill('#query', 'Cagniard');
  await page.locator('#results a[href*="/instrument/k-siren/"]').first().click();
  await ready();
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(models[13]);
  await page.locator('#setting').press('End');
  assert.equal(await page.locator('[data-result]').textContent(), '1400');
  await btn('open').press('Enter');
  await page.locator('[data-part="1"]').press('Enter');
  await shot('projection');
  const link = page.url();
  await page.reload();
  await ready();
  assert.equal(await page.locator('#setting').inputValue(), '14');
  assert.equal(await page.locator('[data-part="1"]').getAttribute('aria-pressed'), 'true');
  await page.locator('.model-turn a').last().press('Enter');
  await ready();
  assert(page.url().includes('k-fourier-synthesis'));
  await page.goBack();
  await ready();
  assert.equal(page.url(), link);
  await page.goForward();
  await ready();
  assert(page.url().includes('k-fourier-synthesis'));
  const touch = await browser.newPage({
    viewport: { width: 768, height: 1024 },
    hasTouch: true,
    isMobile: true,
  });
  await touch.goto(root + 'instrument/a-zenith75/');
  const glass = touch.locator('[data-object]');
  await glass.waitFor();
  await touch.locator('[data-act=open]').tap();
  await touch.locator('[data-part="1"]').tap();
  await glass.evaluate((c) => c.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const tb = await glass.boundingBox(),
    tx = tb.x + tb.width / 2,
    ty = tb.y + tb.height / 2;
  const session = await touch.context().newCDPSession(touch);
  const pinch = (type, distance) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: distance
        ? [
            { x: tx - distance, y: ty, id: 0 },
            { x: tx + distance, y: ty, id: 1 },
          ]
        : [],
    });
  const startImage = await glass.evaluate((c) => c.toDataURL().slice(-4000));
  await pinch('touchStart', 86);
  await pinch('touchMove', 95);
  await pinch('touchMove', 107);
  await pinch('touchEnd', 0);
  await touch.waitForFunction(
    (d) => document.querySelector('[data-object]').toDataURL().slice(-4000) !== d,
    startImage,
  );
  await touch.screenshot({ path: dest + '/tablet.png' });
  assert(await touch.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await touch.close();
  console.log('ok drag, ray picking, language and setting, pause, search, history and touch');
  for (const lang of ['', 'en/']) {
    await page.setViewportSize(lang ? mobile : desktop);
    for (const m of models) {
      try {
        await open(m, lang);
        if ([8, 14, 23, 43, 52, 56].includes(m.no)) await shot(m.key + (lang ? '-390' : ''));
        const actual = await page.evaluate(
          ({ other, start, unit }) => {
            const $ = (s) => document.querySelector(s);
            const read = () => $('[data-result]').textContent;
            const push = (n) => $('[data-act="' + n + '"]').click();
            const canvas = $('canvas[data-object]');
            const frame = document.createElement('canvas');
            frame.width = 240;
            frame.height = 180;
            const ctx = frame.getContext('2d', { willReadFrequently: true });
            const image = () => {
              ctx.clearRect(0, 0, 240, 180);
              ctx.drawImage(canvas, 0, 0, 240, 180);
              const { data } = ctx.getImageData(0, 0, 240, 180);
              let a = 0,
                h = 17;
              for (let i = 0; i < data.length; i++) {
                if (i % 4 === 3 && data[i] > 0) a++;
                h = (Math.imul(31, h) + data[i]) | 0;
              }
              if (a < 25) throw Error('Blank render ' + a);
              return h;
            };
            const initial = read(),
              base = image();
            const slider = $('#setting');
            slider.value = String(other);
            slider.dispatchEvent(new Event('input', { bubbles: true }));
            const value = read(),
              changed = image();
            push('open');
            const exploded = image();
            push('cut');
            const section = image();
            push('cut');
            const parts = Array.from(document.querySelectorAll('[data-part]')).map((p) => {
              p.click();
              return p.getAttribute('aria-pressed');
            });
            push('reset');
            const reset = read() === initial && +slider.value === start && !location.search;
            canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
            const rotation = image();
            canvas.dispatchEvent(new KeyboardEvent('keydown', { key: '+' }));
            const zoom = image();
            const width = document.documentElement.scrollWidth - innerWidth;
            return {
              initial,
              value,
              unit,
              base,
              changed,
              exploded,
              section,
              rotation,
              zoom,
              parts,
              reset,
              width,
            };
          },
          { start: m.start, other: m.other, unit: m.unit },
        );
        results.push({ key: m.key, lang: lang ? 'en' : 'zh', ...actual });
        assert.equal(actual.initial, fmt(m.compute(m.start)));
        assert.equal(actual.value, fmt(m.compute(m.other)));
        assert.notEqual(actual.base, actual.changed, 'parameter render');
        assert.notEqual(actual.changed, actual.exploded, 'exploded render');
        assert.notEqual(actual.exploded, actual.section, 'section render');
        assert.notEqual(actual.base, actual.rotation, 'rotate');
        assert.notEqual(actual.rotation, actual.zoom, 'zoom');
        assert(actual.width <= 1 && actual.reset);
        assert.deepEqual(actual.parts, ['true', 'true', 'true']);
        if (m.no % 10 === 0 || m.no === 58) console.log('ok', lang || 'zh', m.no);
      } catch (e) {
        console.log('FAIL', lang, m.key, e.message.slice(0, 220));
        issues.push([lang, m.key, e.message.slice(0, 260)]);
      }
    }
  }
  const fallback = await browser.newPage({ viewport: mobile });
  await fallback.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...opts) {
      return type.startsWith('webgl') ? null : orig.call(this, type, ...opts);
    };
  });
  await fallback.goto(root + 'instrument/k-organ-pipe/?setting=99');
  await fallback.waitForSelector('[data-render="static"]');
  assert.equal(await fallback.locator('#setting').inputValue(), '1');
  await fallback.click('[data-act=compare]');
  assert.equal(await fallback.locator('[data-result]').textContent(), '440');
  assert.equal(await fallback.locator('#comparison img:visible').count(), 2);
  await fallback.close();
  const plain = await browser.newPage({ viewport: mobile, javaScriptEnabled: false });
  await plain.goto(root + 'en/instrument/cn2033/');
  await plain.click('#comparison summary');
  assert.equal(await plain.locator('figcaption:visible').count(), 2);
  assert.equal(await plain.locator('.model-console button:visible').count(), 0);
  assert.equal(await plain.locator('[data-result]').textContent(), '50');
  await plain.close();
  console.log('ok static fallback both without WebGL and without JavaScript');
} finally {
  await browser.close();
  await writeFile(dest + '/results.json', JSON.stringify({ root, results, issues }, null, 2));
}
console.log('3D', results.length, 'pages', issues.length, 'issues', JSON.stringify(issues.slice(0, 3)));
assert.equal(results.length, 116);
assert.deepEqual(issues, []);
