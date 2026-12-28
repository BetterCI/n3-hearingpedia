// Run against pnpm preview, with Playwright supplied by PLAYWRIGHT_PATH when needed.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { methods } from '../src/museum/speech-dsp.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = (process.env.MUSEUM_PREVIEW || 'http://127.0.0.1:4321/n3-hearingpedia/') + 'museum/';
const out = 'artifacts/speech-views/';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: ['--mute-audio'],
});
const errors = [];
async function examine(width, height, language, lobby) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: width < 1000,
    reducedMotion: width === 320 ? 'reduce' : 'no-preference',
  });
  page.setDefaultTimeout(14000);
  const name = language + '-' + width;
  page.on('pageerror', (e) => errors.push(name + ' ' + e.stack));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(name + ' ' + m.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url() + ' ' + r.status());
  });
  await page.addInitScript(() => {
    window.probes = [];
    // Exercise the zero performance timestamp returned by some Chrome devices.
    if (window.innerWidth === 320) {
      const original = AudioContext.prototype.getOutputTimestamp;
      AudioContext.prototype.getOutputTimestamp = function () {
        if (this.currentTime < 0.4) return { contextTime: this.currentTime, performanceTime: 0 };
        return original.call(this);
      };
    }
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const buffer = this.buffer;
      const left = buffer.getChannelData(0),
        right = buffer.getChannelData(1);
      window.probes.push({
        rate: buffer.sampleRate,
        peak: left.reduce((m, x) => Math.max(m, Math.abs(x)), 0),
        equal: left.every((x, i) => x === right[i]),
      });
      return start.apply(this, args);
    };
  });
  const count = () => page.evaluate(() => window.probes.length);
  const check = async (n) => {
    await page.waitForFunction(
      (n) => window.probes.length === n && document.querySelector('#speech-meter').value > 0,
      n,
    );
    const { rate, peak, equal } = await page.evaluate(() => window.probes.at(-1));
    assert.ok(equal && peak > 0.04 && peak <= 0.72001 && rate === 16000);
    assert.equal(await page.locator('#speech-error').textContent(), '');
    assert.equal(await page.locator('[data-speech][aria-pressed=true]').count(), 1);
  };
  async function tap(selector) {
    const b = page.locator(selector);
    if (width < 1000) await b.tap();
    else await b.click();
  }
  const hear = async (selector) => {
    const n = await count();
    await tap(selector);
    await check(n + 1);
  };
  const shot = async (label) => {
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      name + ' overflow',
    );
    await page
      .locator('#speech')
      .screenshot({ path: out + name + label + '.jpg', quality: 90, animations: 'disabled' });
  };
  try {
    await page.goto(root + (lobby ? '' : 'speech/') + '?lang=' + language + (lobby ? '' : '&method=atomic'));
    if (lobby) {
      assert.ok(
        !(await page.evaluate(() =>
          performance.getEntriesByType('resource').some((e) => e.name.includes('listening/sine-')),
        )),
      );
      await tap('.foyer a[href="#speech"]');
    }
    await page.waitForFunction(() => document.querySelector('#speech-time')?.textContent.length > 0);
    assert.equal(await count(), 0);
    assert.equal(await page.locator('#speech details[open]').count(), 0);
    assert.equal(await page.locator('html').getAttribute('lang'), language === 'en' ? 'en' : 'zh-CN');
    await page
      .locator('.cuts img')
      .evaluateAll(async (images) => Promise.all(images.map((img) => img.decode())));
    const covers = await page
      .locator('.cuts img')
      .evaluateAll((images) => images.map((img) => [img.currentSrc, img.naturalWidth, img.naturalHeight]));
    assert.equal(new Set(covers.map(([src]) => src)).size, methods.length);
    assert.ok(covers.every(([, w, h]) => w === 720 && h === 460));
    await shot('-ready');
    if (!lobby) await page.screenshot({ path: out + name + '-screen.jpg', quality: 85 });
    if (width === 320) await page.waitForFunction(() => performance.now() > 3000);
    const graphs = new Set();
    for (const k of [...methods, 'original']) {
      await hear('[data-speech="' + k + '"]');
      const playing = page.locator('.cuts [aria-pressed=true]');
      assert.equal(await page.locator('.cuts progress:visible').count(), k === 'original' ? 0 : 1);
      if (k !== 'original' && width !== 320) {
        await page.waitForFunction(() => {
          const canvas = document.querySelector('.cuts [aria-pressed=true] canvas:not([hidden])');
          return canvas
            ?.getContext('2d')
            .getImageData(0, 0, 720, 460)
            .data.some((v) => v !== 0);
        });
        assert.equal(await page.locator('.cuts canvas:visible').count(), 1);
        if (width === 1440 && k === 'atomic')
          await playing.screenshot({ path: out + name + '-lit.jpg', quality: 90 });
      } else assert.equal(await page.locator('.cuts canvas:visible').count(), 0);
      graphs.add(await page.locator('#speech-spectrum').evaluate((el) => el.toDataURL()));
      assert.equal(await page.locator('[data-speech][aria-pressed=true]').getAttribute('data-speech'), k);
    }
    assert.equal(graphs.size, 7);
    await tap('#speech-original');
    assert.ok(await page.locator('.rail .halt').isDisabled());
    await hear('[data-speech=sine]');
    await tap('[data-speech=sine] .caption');
    assert.ok(await page.locator('.rail .halt').isDisabled());
    assert.equal(await page.locator('.cuts canvas:visible,.cuts progress:visible').count(), 0);
    await hear('[data-speech=sine] img');
    await tap('#speech-text summary');
    const before = await page.locator('#speech-transcript').textContent();
    await hear('#speech-more');
    assert.notEqual(await page.locator('#speech-transcript').textContent(), before);
    assert.ok(!(await page.locator('#speech-transcript').isVisible()));
    await hear('#speech-more');
    await hear('[data-spoken="' + (language === 'en' ? 'zh' : 'en') + '"]');
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('.rail .halt').isDisabled());
    await hear('[data-speech=atomic]');
    await tap('#speech-method summary');
    assert.equal(await page.locator('#speech-ratio').textContent(), '3/32');
    assert.equal(await page.locator('[data-preset="1"]').getAttribute('aria-pressed'), 'true');
    for (const [i, p] of [
      [0, 1],
      [2, 6],
      [1, 3],
    ]) {
      await hear('[data-preset="' + i + '"]');
      assert.equal(await page.locator('#speech-ratio').textContent(), p + '/32');
      assert.ok(
        await page.evaluate(
          (p) =>
            performance.getEntriesByType('resource').some((e) => e.name.endsWith('-atomic-' + p + '.wav')),
          p,
        ),
      );
    }
    await tap('.rail .halt');
    await shot('-details');
    const url = lobby ? await page.locator('#speech-link').getAttribute('href') : page.url();
    assert.ok(url.includes('method=atomic') && url.includes('p=3') && url.includes('clip=restoration'));
    if (lobby) {
      await hear('[data-speech=mosaic]');
      await tap('#hear');
      await page.waitForFunction(() => document.querySelector('#playing').value > 0);
      assert.equal(await page.locator('[data-speech][aria-pressed=true]').count(), 0);
      await hear('[data-speech=atomic]');
      assert.ok(!(await page.locator('#playing').isVisible()));
    }
    await page.goto(url);
    assert.equal(await count(), 0);
    await page.waitForFunction(() => document.querySelector('#speech-time')?.textContent.length > 0);
    assert.equal(await page.locator('[data-preset="1"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#speech-count').textContent(), '3 / 3');
    await tap('#lang');
    await tap('[data-open=mode]');
    await page.locator('#teacher').check();
    await page.keyboard.press('Escape');
    assert.ok(!(await page.locator('#speech-original').isVisible()));
    assert.ok(!(await page.locator('#speech-method').isVisible()));
    await page.locator('[data-speech=interrupted]').focus();
    const n = await count();
    await page.keyboard.press('Enter');
    await check(n + 1);
    await page.waitForFunction(() => document.querySelector('.rail .halt').disabled);
    console.log(
      'OK',
      name,
      lobby ? 'lobby and share' : 'standalone',
      '6 covers, light, reference, settings, audio, language, teacher mode, keyboard',
    );
  } catch (e) {
    await page.screenshot({ path: out + name + '-failed.jpg' });
    console.error(
      name,
      page.url(),
      await page.evaluate(() => [window.probes?.length, document.querySelector('#speech-meter')?.value]),
      errors,
      await page.locator('#speech-error').allTextContents(),
    );
    throw e;
  } finally {
    await page.close();
  }
}
try {
  for (const spec of [
    [1440, 900, 'zh', true],
    [390, 844, 'zh', false],
    [820, 1140, 'en', true],
    [320, 720, 'en', false],
  ])
    await examine(...spec);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
