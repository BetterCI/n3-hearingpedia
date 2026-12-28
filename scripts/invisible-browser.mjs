// Run against pnpm preview, with Playwright supplied by PLAYWRIGHT_PATH when needed.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { works } from '../src/museum/invisible-data.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = (process.env.MUSEUM_PREVIEW || 'http://127.0.0.1:4321/n3-hearingpedia/') + 'museum/';
const out = 'artifacts/invisible-views/';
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
  const loader = async (url) => {
    await page.goto(root + url + '?lang=' + language, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('.artwork[aria-busy]'));
    assert.equal(await count(), 0);
  };
  const layout = async () => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), page.url());
  };
  const press = async (selector) => {
    if (width < 1000) await page.locator(selector).tap();
    else await page.locator(selector).click();
  };
  const sound = async (work, selector) => {
    const n = await count(),
      card = '#work-' + work.key;
    await press(card + ' ' + selector);
    await page.waitForFunction(
      ([n, card]) => window.probes.length === n + 1 && document.querySelector(card + ' progress').value > 0,
      [n, card],
    );
    const p = await page.evaluate(() => window.probes.at(-1));
    assert.ok(p.peak > 0.035 && p.peak < 0.72 && p.equal && p.rate === 16000, JSON.stringify(p));
    assert.equal(await page.locator('.artwork[aria-pressed=true]').count(), 1);
    assert.equal(await page.locator(card + ' canvas').isVisible(), width !== 320);
  };
  try {
    await loader('invisible/');
    assert.equal(await page.locator('[data-work]').count(), 10);
    assert.equal(await page.locator('html').getAttribute('lang'), language === 'en' ? 'en' : 'zh-CN');
    for (const w of works) {
      const sel = '#work-' + w.key;
      await sound(w, '.artwork');
      await page.locator(sel + ' img').evaluate((el) => el.decode());
      if (width === 1440) {
        for (const [i] of w.sounds.entries()) await sound(w, '[data-sound="' + i + '"]');
        if (w.speech) {
          await sound(w, '.tongue');
          for (const [i] of w.sounds.entries()) await sound(w, '[data-sound="' + i + '"]');
          await sound(w, '.tongue');
        }
      }
    }
    await press('.rail .halt');
    await layout();
    await page.locator('#invisible').screenshot({ path: out + name + '-gallery.jpg', quality: 77 });
    if (width === 1440 || width === 390) {
      for (const w of works) {
        await loader('invisible/' + w.key + '/');
        assert.equal(await page.locator('h1:visible').last().innerText(), w.name[language === 'en' ? 1 : 0]);
        await sound(w, '.artwork');
        assert.ok(
          await page.locator('[data-sound][aria-pressed=true]').evaluate((el) => {
            const css = getComputedStyle(el);
            return css.backgroundColor !== 'rgba(0, 0, 0, 0)' && css.backgroundColor !== css.color;
          }),
        );
        await page.screenshot({ path: out + name + '-' + w.key + '.jpg', quality: 76 });
        await page.keyboard.press('Escape');
        await press('.world summary');
        assert.equal(await page.locator('.notes a').first().getAttribute('href'), 'https://doi.org/' + w.doi);
        await layout();
      }
    }
    await loader('invisible/quilt/');
    await press('#lang');
    await press('[data-open=mode]');
    await page.locator('#teacher').check();
    await page.keyboard.press('Escape');
    assert.ok(!(await page.locator('.world summary').isVisible()));
    assert.equal(await page.locator('[data-sound="0"]').innerText(), 'A');
    await page.locator('.artwork').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.probes.length === 1);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.artwork').getAttribute('aria-pressed'), 'false');
    await page.evaluate(() => sessionStorage.clear());
    await loader(lobby ? '' : 'speech/');
    await sound(works[0], '.artwork');
    await press('[data-speech=atomic]');
    await page.waitForFunction(() => window.probes.length === 2);
    assert.equal(await page.locator('.artwork[aria-pressed=true]').count(), 0);
    await sound(works[1], '.artwork');
    assert.equal(await page.locator('[data-speech][aria-pressed=true]').count(), 0);
    await press('#work-jitter .artwork');
    assert.ok(await page.locator('.rail .halt').isDisabled());
    await layout();
    console.log('OK', name, '10 covers, audio, stop, language, teacher, keyboard, handover, layout');
  } catch (err) {
    console.log(name, page.url(), errors, await page.locator('.error:not(:empty)').allTextContents());
    await page.screenshot({ path: out + name + '-failed.jpg' });
    throw err;
  } finally {
    await page.close();
  }
}
try {
  for (const spec of [
    [1440, 900, 'zh', true],
    [390, 844, 'en', false],
    [820, 1080, 'en', true],
    [320, 720, 'zh', false],
  ])
    await examine(...spec);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
