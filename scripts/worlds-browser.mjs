import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { worlds, routes } from '../src/worlds/catalog.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const site = process.env.WORLDS_PREVIEW || 'http://127.0.0.1:4398/n3-hearingpedia/',
  root = site + 'worlds/';
const out = process.env.WORLDS_OUTPUT || 'artifacts/worlds/';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: ['--mute-audio', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const errors = [],
  stats = [];
async function open(width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    reducedMotion: 'reduce',
    hasTouch: width < 1000,
  });
  page.on('pageerror', (e) => errors.push(page.url() + ' ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(page.url() + ' ' + m.text());
  });
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.url() + ' ' + res.status());
  });
  await page.addInitScript(() => {
    window.signals = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer.numberOfChannels < 2) return start.apply(this, args);
      const x = this.buffer.getChannelData(0),
        y = this.buffer.getChannelData(1);
      window.signals.push({
        at: this.context.currentTime,
        offset: args[1] || 0,
        rms: Math.sqrt(x.reduce((s, v, i) => s + v * v + y[i] * y[i], 0) / x.length),
      });
      return start.apply(this, args);
    };
  });
  return page;
}
const ready = (page) =>
  page.waitForFunction(() => /耳机|Headphones/.test(document.querySelector('#status')?.textContent), null, {
    timeout: 25000,
  });
async function visit(page, path, capture = '') {
  const displayPath = path.split(/[?#&]cfg=/)[0];
  console.log('visit', displayPath, page.viewportSize().width);
  const start = Date.now();
  const response = await page.goto(root + path);
  assert.ok(response.ok(), path);
  if (path) await ready(page);
  const width = page.viewportSize().width;
  const size = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    performance.getEntriesByType('resource').reduce((s, e) => s + e.transferSize, 0),
  ]);
  if (size[0] > width + 1) errors.push(path + ' width ' + size[0] + ' at ' + width);
  stats.push([displayPath, width, Date.now() - start, size[1]]);
  if (capture) await page.screenshot({ path: out + capture + '-' + width + '.png' });
}
try {
  const page = await open(1440, 900);
  await visit(page, '', 'home');
  await page.click('[data-start]');
  await ready(page);
  await page.waitForFunction(() => window.signals.length);
  await page.waitForTimeout(400);
  await page.click('[data-go="lane:0"]');
  await page.waitForFunction(() => window.signals.length === 2);
  const [a, b] = await page.evaluate(() => window.signals);
  assert.ok(a.rms > 0 && b.rms > 0 && b.offset > 0 && Math.abs(b.at - a.at - b.offset) < 0.06);
  await page.click('#stop');
  await page.click('#view3d');
  await page.waitForSelector('#field');
  await page.screenshot({ path: out + 'spatial.png' });
  await page.click('#view3d');
  await page.click('[data-go="tab:model"]');
  await page.screenshot({ path: out + 'start.png' });
  for (const [w, h] of [
    [390, 844],
    [820, 1140],
    [320, 700],
  ]) {
    const m = await open(w, h);
    await visit(m, '', 'home');
    await visit(m, 'party/', 'party');
    await m.click('#lang');
    await ready(m);
    await m.screenshot({ path: out + 'en-' + w + '.png' });
    await m.click('#play');
    await m.waitForFunction(() => window.signals.length);
    await m.click('#stop');
    await m.close();
  }
  console.log('first screens', stats, errors);
  {
    const kiosk = await open(1100, 780);
    await kiosk.clock.install();
    await visit(kiosk, 'party/?kiosk=1&lang=en');
    assert.equal(await kiosk.evaluate(() => window.signals.length), 0);
    await kiosk.click('#favorite');
    await kiosk.click('#play');
    await kiosk.waitForFunction(() => window.signals.length === 1);
    await kiosk.keyboard.press('Escape');
    assert.match(await kiosk.locator('#play').textContent(), /Play/);
    await kiosk.click('#prefs');
    await kiosk.check('[data-k="silent"]');
    await kiosk.click('#close');
    assert.ok(await kiosk.locator('#play').isDisabled());
    assert.equal(await kiosk.evaluate(() => localStorage.getItem('n3:worlds:1')), null);
    await kiosk.clock.fastForward(181000);
    await kiosk.waitForURL(root + '?lang=en&kiosk=1');
    assert.ok(await kiosk.locator('[data-start]').isVisible());
    assert.equal(await kiosk.evaluate(() => sessionStorage.getItem('n3:worlds:silent')), 'false');
    await kiosk.close();
    console.log('kiosk, silent browsing and emergency stop OK');
  }
  if (!process.argv.includes('--quick')) {
    for (const w of process.argv.includes('--media') ? [] : worlds) {
      await visit(page, w.id + '/?lang=zh', w.id);
      if (w.id === 'space') assert.match(await page.locator('#readout').textContent(), /ITD .*ILD/);
      await page.click('#play');
      await page.waitForFunction(() => window.signals.length);
      assert.ok(await page.evaluate(() => window.signals[0].rms > 0));
      await page.click('[data-go="lane:0"]');
      await page.click('[data-go="lane:1"]');
      await page.click('#stop');
      await page.click('#lang');
      await ready(page);
      await page.selectOption('#mode', '2');
      await page.waitForSelector('#analysis canvas');
      await page.selectOption('#mode', '1');
      await page.click('#lesson summary');
      await page.click('[data-go="tab:scene"]');
      await page.locator('[data-k="dist"]').press('ArrowRight');
      await ready(page);
      await page.click('[data-go="tab:tasks"]');
      await page.click('[data-go="locate"]');
      await ready(page);
      await page.click('[data-go="locate"]');
      await page.waitForSelector('.log');
    }
    await visit(page, 'life/?lang=zh');
    const agePlot = page.locator('#agePlot');
    await agePlot.screenshot({ path: out + 'population.png' });
    assert.match(await page.locator('#readout').textContent(), /10.6 \/ 18.9 \/ 31.5/);
    await page.locator('[data-k="age"]').press('Home');
    await ready(page);
    assert.equal(await agePlot.count(), 0);
    assert.match(await page.locator('#panel').textContent(), /保留原声/);
    await visit(page, 'party/?lang=en');
    await page.locator('[data-k="talkers"]').press('Home');
    await page.locator('[data-k="snr"]').press('Home');
    await ready(page);
    await page.click('[data-go="tab:tasks"]');
    await page.locator('#volume').press('Home');
    await page.click('#play');
    await page.click('[data-go="answer:0"]');
    assert.match(await page.textContent('#status'), /Listen first/);
    await page.click('#stop');
    await page.locator('#volume').press('ArrowRight');
    await page.click('#play');
    await page.waitForFunction(() => parseFloat(document.querySelector('#clock').value) > 0.4);
    await page.click('[data-go="answer:0"]');
    assert.match(await page.textContent('#panel'), /✓.*Source SNR -11\.7 dB/);
    await page.click('#stop');
    await visit(page, 'loss/?lang=zh');
    const plot = page.locator('#audioPlot');
    await page.locator('#panel').screenshot({ path: out + 'thresholds.png' });
    const box = await plot.boundingBox();
    assert.ok(Math.abs(box.width / box.height - 622 / 633) < 0.002);
    await plot.click({ position: { x: box.width * 276 / 622, y: box.height * 302 / 633 } });
    await ready(page);
    assert.equal(await page.inputValue('[data-k="hl2"]'), '40');
    await page.click('[data-go="ear:1"]');
    assert.equal(await page.inputValue('[data-k="hl2"]'), '10');
    await page.click('[data-go="ear:0"]');
    await page.click('[data-go="lane:0"]');
    assert.equal(await plot.count(), 0);
    await page.click('[data-go="lane:1"]');
    assert.equal(await page.inputValue('[data-k="hl2"]'), '40');
    await page.click('[data-go="clone"]');
    await ready(page);
    await page.locator('[data-k="hl0"]').press('ArrowRight');
    await ready(page);
    await page.click('[data-go="lane:1"]');
    assert.equal(await page.locator('[data-k="hl0"]').inputValue(), '5');
    await page.click('[data-go="lane:2"]');
    assert.equal(await page.locator('[data-k="hl0"]').inputValue(), '10');
    await page.click('[data-go="remove"]');
    await ready(page);
    await page.click('[data-go="preset:8"]');
    await ready(page);
    assert.equal(await page.inputValue('[data-k="smear"]'), '0');
    await page.locator('[data-k="hl0"]').press('ArrowLeft');
    await ready(page);
    await page.click('[data-go="add"]');
    await page.click('[data-go="add"]');
    await ready(page);
    assert.equal(await page.locator('.lane').count(), 4);
    await page.check('[data-k="match"]');
    await ready(page);
    await page.click('#blind');
    await ready(page);
    assert.equal(await page.locator('[data-slot]').count(), 0);
    await page.click('#blind');
    await ready(page);
    await page.click('#share');
    await page.waitForSelector('#card[data-ok]');
    const share = new URL(await page.inputValue('#link'));
    assert.ok(!share.searchParams.has('cfg') && share.hash.startsWith('#cfg='));
    const shared = new URLSearchParams(share.hash.slice(1)).get('cfg');
    assert.equal(JSON.parse(shared).slots.length, 4);
    await page.click('#close');
    // Open the link as a recipient, with a fresh document even for the same route.
    await page.goto('about:blank');
    await visit(page, 'loss/' + share.search + share.hash);
    assert.equal(await page.locator('.lane').count(), 4);
    await visit(page, 'loss/?lang=zh&cfg=' + encodeURIComponent(shared));
    assert.equal(await page.locator('.lane').count(), 4);
    await page.click('#reset');
    await ready(page);
    await page.click('#input');
    await page.setInputFiles('#file', 'public/museum/listening/sine-zh.wav');
    await page.waitForSelector('dialog', { state: 'hidden' });
    await ready(page);
    await page.click('#input');
    const download = page.waitForEvent('download');
    await page.click('[data-go="export"]');
    assert.ok((await download).suggestedFilename().endsWith('.wav'));
    await page.click('[data-go="record"]');
    // The fake device may take longer than the recording itself to initialize.
    await page.waitForFunction(() => /正在录音|Recording…/.test(document.querySelector('#notice')?.textContent));
    await page.waitForTimeout(1600);
    await page.click('[data-go="record"]');
    await page.waitForSelector('dialog', { state: 'hidden' });
    await ready(page);
    console.log('file/import/record OK');
    await page.click('#build');
    await ready(page);
    await page.locator('[data-k="spacing"]').press('End');
    await ready(page);
    await page.click('#prefs');
    await page.click('[data-go="test:0"]');
    await page.click('[data-go="test:1"]');
    await page.click('#close');
    for (const r of routes.filter((r) => r.path.includes('/'))) {
      await visit(page, r.path + '/?lang=en');
      await page.click('#play');
      await page.waitForFunction(() => window.signals.length > 0);
      assert.ok(await page.evaluate(() => window.signals[0].rms > 0), r.path);
      await page.click('#stop');
    }
    for (const w of [1440, 1100, 930, 390]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(site);
      assert.ok(await page.locator('.world-door').count());
      await page.screenshot({ path: out + 'site-' + w + '.png' });
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1))
        errors.push('header overflow ' + w);
    }
    for (const route of [
      'museum/',
      'hospital/',
      'lab/virtual-spatial-hearing/',
      'lab/virtual-hearing-aid/',
      'lab/vocoder/',
      'concepts/comparative-hearing/',
    ]) {
      const res = await page.goto(site + route);
      assert.ok(res.ok(), route);
    }
  }
  console.log(stats.length, 'views');
  assert.deepEqual(errors, []);
} finally {
  writeFileSync(out + 'result.json', JSON.stringify({ stats, errors }, null, 2));
  console.log('errors', errors);
  await browser.close();
}
