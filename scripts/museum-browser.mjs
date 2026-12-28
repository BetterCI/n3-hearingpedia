// Run against pnpm preview. Supply Playwright via PLAYWRIGHT_PATH if not locally installed.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { collection } from '../src/museum/catalog.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const site = process.env.MUSEUM_PREVIEW || 'http://127.0.0.1:4321/n3-hearingpedia/';
const root = site + 'museum/';
const out = 'artifacts/museum-views/';
mkdirSync(out, { recursive: true });
const quick = process.argv.includes('--quick');
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: ['--mute-audio'],
});
const errors = [];
const size = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
  tablet: { width: 820, height: 1140 },
};
async function open(device) {
  const page = await browser.newPage({
    viewport: size[device],
    hasTouch: device !== 'desktop',
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(30000);
  page.on('console', (c) => {
    if (c.type() === 'error') errors.push(c.text());
  });
  page.on('pageerror', (err) => errors.push(page.url() + ': ' + err.stack));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url() + ' ' + r.status());
  });
  return page;
}
async function snap(page, name, full = false) {
  const issues = await page.evaluate(() => ({
    spill: document.documentElement.scrollWidth - innerWidth,
    bad: [...document.images]
      .filter((i) => i.src && i.loading !== 'lazy' && i.complete && !i.naturalWidth)
      .map((i) => i.src),
  }));
  if (issues.spill > 1 || issues.bad.length) errors.push(name + JSON.stringify(issues));
  await page.screenshot({ path: out + name + '.jpg', quality: 82, fullPage: full, animations: 'disabled' });
}
async function lobby(device) {
  const page = await open(device);
  await page.goto(root);
  await snap(page, device + '-0');
  await page.locator('#lang').click();
  await snap(page, device + '-en');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  await page.locator('#lang').click();
  await page.locator('.foyer .primary').click();
  await page.waitForURL('**/museum/shepard/');
  await snap(page, device + '-1');
  await page.close();
}
async function walk(device, e) {
  const page = await open(device);
  const key = device + '-' + e.id;
  try {
    await page.goto(root + e.id + '/' + (device === 'mobile' ? '?lang=en' : ''));
    assert.equal(await page.locator('#discovery').isVisible(), false);
    assert.equal(await page.locator('#unsure').isDisabled(), true);
    assert.equal(await page.locator('.rail .halt').isDisabled(), true);
    await snap(page, key);
    await page.click('#play');
    await page.waitForFunction(() => document.querySelector('.instrument progress').value > 0, null, {
      timeout: 20000,
    });
    if (e.h === 3) await snap(page, key + '-stimulus');
    await page.waitForFunction(() => !document.querySelector('#unsure').disabled, null, { timeout: 45000 });
    await page.fill('#report', 'a < b | 观察');
    await page.click('#submit');
    await page.click('#reveal');
    await page.waitForSelector('#discovery');
    assert.match(await page.locator('#response').innerText(), /a < b/);
    assert.equal(await page.locator('#plot').isVisible(), true);
    assert.equal(await page.locator('#insight h2').innerText(), e.name[+(device === 'mobile')]);
    await page.locator('details').evaluate((el) => (el.open = true));
    await page.evaluate(() => scrollTo(0, 0));
    await snap(page, key + '-after', true);
    await page.click('[data-condition="1"]');
    if ([1, 3, 4].includes(e.device)) await page.click('[data-route="swap"]');
    await page.locator('#dial').press('Home');
    await page.click('#again');
    await page.waitForFunction(() => document.querySelector('.instrument progress').value > 0);
    await page.locator('.rail .halt').evaluate((b) => b.click());
    assert.ok(await page.locator('.rail .halt').isDisabled());
    await page.click('#reset');
    assert.equal(await page.locator('#dial').inputValue(), String(e.range[3]));
    await page.locator('#plot').click();
    await page.waitForFunction(() => document.querySelector('.instrument progress').value > 0);
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('.rail .halt').isDisabled());
    await page.click('#save');
    assert.equal(await page.locator('#save').getAttribute('aria-pressed'), 'true');
    if (e.id === 'mcgurk' || e.id === 'shepard') {
      await page.click('.roomhead [data-open=print]');
      await page.fill('#signature', '小小科学家');
      await page.waitForFunction(() => document.querySelector('#souvenir').naturalWidth === 1080);
      await snap(page, key + '-print');
      const png = await page.locator('#souvenir').getAttribute('src');
      writeFileSync(out + key + '-qr.png', Buffer.from(png.split(',')[1], 'base64'));
    }
    console.log('OK', key);
  } catch (err) {
    console.log(key, err.message);
    errors.push(
      key +
        ' ' +
        err.message +
        ' ' +
        (await page
          .locator('body')
          .innerText()
          .then((s) => s.slice(0, 170))),
    );
    await snap(page, key + '-failed');
  } finally {
    await page.close();
  }
}
async function controls() {
  const page = await open('desktop');
  await page.goto(root);
  for (const width of [320, 375, 620, 768, 921, 1024, 1101, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    for (let i = 0; i < 2; i++) {
      await page.click('#lang');
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        0,
        'menu width ' + width,
      );
    }
  }
  await page.setViewportSize(size.desktop);
  await page.click('.headset');
  for (const side of ['left', 'right']) {
    await page.click('[data-ear=' + side + ']');
    await page.waitForFunction(() => document.querySelector('#listen progress').value > 0);
    await page.click('#listen .halt');
  }
  await page.locator('#level').press('ArrowLeft');
  await page.click('#listen .close');
  await page.click('.paths a[href*="tour=5"]');
  await page.waitForURL('**/museum/shepard/?tour=5');
  assert.equal(
    await page.locator('#next').getAttribute('href'),
    new URL(root).pathname + 'continuity/?tour=5',
  );
  await page.click('#next');
  await page.waitForURL('**/museum/continuity/?tour=5');
  await page.click('#play');
  await page.waitForFunction(() => document.querySelector('.instrument progress').value > 0);
  await page.click('.rail .halt');
  assert.ok(await page.locator('#unsure').isDisabled());
  await page.click('[data-open=mode]');
  await page.check('#teacher');
  assert.ok(await page.locator('#hide').isChecked());
  await page.click('#mode .close');
  await page.click('#play');
  await page.waitForFunction(() => !document.querySelector('#unsure').disabled);
  await page.click('#unsure');
  assert.ok(await page.locator('#locked').isVisible());
  assert.ok(await page.locator('#reveal').isHidden());
  await page.click('[data-open=mode]');
  await page.uncheck('#hide');
  await page.click('#mode .close');
  await page.click('#reveal');
  await page.click('#blind');
  await page.waitForFunction(() => document.querySelector('.instrument progress').value > 0);
  assert.ok(await page.locator('#discovery').isHidden());
  await page.waitForSelector('#discovery');
  await page.click('#save');
  await page.reload();
  await page.click('[data-open=passport]');
  assert.equal(await page.locator('.visited').count(), 1);
  assert.match(await page.locator('.visited').innerText(), /♥/);
  await page.click('#passport .close');
  await page.click('[data-open=mode]');
  await page.click('#class-random');
  await page.waitForURL((u) => u.pathname !== new URL(root).pathname + 'continuity/');
  const picked = collection.find((e) => page.url().endsWith('/' + e.id + '/'));
  assert.ok([0, 2].includes(picked.device));
  await page.click('[data-open=mode]');
  await page.uncheck('#teacher');
  await page.click('#project');
  await page.waitForFunction(() => document.fullscreenElement || document.body.classList.contains('project'));
  await page.click('[data-open=mode]');
  await page.check('#kiosk');
  await page.waitForURL(root);
  assert.ok(await page.locator('[data-open=passport]').isHidden());
  await page.close();
  console.log(
    'OK resizing, ear check, stop during playback, five-minute links, teacher lock, blind trial, stamps, favourites, classroom random, projection, kiosk',
  );
}
try {
  for (const device of Object.keys(size)) await lobby(device);
  const home = await open('desktop');
  await home.goto(site);
  await snap(home, 'home');
  await home.goto(root);
  await home.evaluate(() => document.querySelectorAll('img').forEach((i) => (i.loading = 'eager')));
  await home.waitForFunction(() => [...document.images].filter((i) => i.src).every((i) => i.complete));
  await snap(home, 'lobby', true);
  await home.close();
  if (!quick) {
    await controls();
    const queue = ['desktop', 'mobile'].flatMap((device) => collection.map((e) => [device, e]));
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        while (queue.length) {
          await walk(...queue.shift());
          if (errors.length > 10) break;
        }
      }),
    );
  }
} finally {
  await browser.close();
  console.log('Browser issues', JSON.stringify(errors, null, 2));
  if (errors.length) process.exitCode = 1;
}
