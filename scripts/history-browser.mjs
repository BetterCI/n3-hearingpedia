// Optional browser acceptance checks against a local production preview. Requires Playwright.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { paths } from '../src/data/history/guide.ts';
import { counts } from '../src/data/history/chronology.ts';
const { chromium } = createRequire(import.meta.url)('playwright');
const prefix = (process.env.BASE_PATH || '/n3-hearingpedia').replace(/\/$/, '');
const site = 'http://127.0.0.1:' + (process.env.HISTORY_PORT || '4351') + prefix + '/';
const home = site + 'history/';
const dest = 'artifacts/hearing-history/' + (process.env.BASE_PATH ? 'browser-alternate' : 'browser');
await mkdir(dest, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.HISTORY_CHROME || undefined,
});
const issues = [],
  ran = [],
  optional = new Set();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5500);
  page.on('pageerror', (e) => issues.push([page.url(), e.message]));
  page.on('response', (r) => {
    if (r.url() === site + 'visitor-stats.json' && r.status() === 404 && !page.url().startsWith(home))
      optional.add('Mother site: optional CI visitor snapshot absent');
    else if (r.status() >= 400 && r.url().startsWith(site)) issues.push([r.url(), r.status()]);
  });
  await page.route('**/*', (route) =>
    route.request().url().startsWith(site) ? route.continue() : route.abort(),
  );
  const click = (s) => page.locator(s).first().click();
  const visit = async (s = '', base = home) => {
    const response = await page.goto(base + s, { waitUntil: 'load' });
    assert.equal(response.status(), 200, base + s);
  };
  const shot = async (name) => {
    await page.screenshot({ path: dest + '/' + name + '.png', animations: 'disabled' });
  };
  const checkWidth = async (label) => {
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (scroll > 1) issues.push([label, 'overflow', scroll]);
  };
  const run = async (title, fn) => {
    try {
      await fn();
      ran.push(title);
      console.log('ok', title);
    } catch (e) {
      issues.push([title, String(e).slice(0, 330)]);
      console.log('FAIL', title, String(e).slice(0, 330));
    }
  };
  await run('Home and cross-links', async () => {
    await visit('', site);
    assert.match(await page.locator('a.history-entry').innerText(), /AI 整理，暂未专业审核，仅供了解参考/);
    await click('a.history-entry');
    assert.equal(page.url(), home);
    await visit('people/', site);
    assert.equal(await page.locator('a[href*="/history/people/"]').count(),0);
    await visit('lab/', site);
    await click('a[href$="/history/workshop/"]');
    await page.locator('#filter').waitFor();
    await visit('concepts/georg-von-bekesy/', site);
    await click('a[href$="/history/exhibit/13/"]');
    await page.locator('#controls').waitFor();
    await visit('map/', site);
    await page.locator('main').waitFor();
    await visit('search/?q=Vocoder', site);
    await page.locator('#find-list a[href*="/concepts/"]').first().waitFor({ timeout: 12000 });
  });
  for (const [w, h] of [
    [390, 844],
    [768, 1024],
    [1440, 900],
    [1920, 1080],
  ]) {
    await run('Layout ' + w, async () => {
      await page.setViewportSize({ width: w, height: h });
      for (const path of [
        '',
        'hall/01/',
        'exhibit/02/',
        'exhibit/10/',
        'exhibit/13/',
        'century/',
        'future/',
        'en/exhibit/02/',
        'en/',
      ]) {
        await visit(path);
        await checkWidth(w + ':' + path);
        if (path.startsWith('exhibit')) await page.locator('.bench').evaluate((el) => el.scrollIntoView());
        if (path === 'future/') {
          await page.locator('#last').evaluate((el) => el.scrollIntoView());
          const width = await page.locator('#last img').evaluate(async (el) => {
            await el.decode();
            return el.naturalWidth;
          });
          assert.ok(width > 0);
        }
        await shot(w + '-' + (path.replaceAll('/', '-') || 'home'));
        if (path === 'exhibit/13/') {
          await page.locator('#evidence').evaluate((el) => el.scrollIntoView());
          await shot(w + '-evidence');
        }
      }
    });
  }
  await page.setViewportSize({ width: 1366, height: 890 });
  await run('Sample i18n, hall origin, reload', async () => {
    await visit('hall/11/');
    await click('[data-card="02"]');
    await click('a[href="#evidence"]');
    await click('#switch');
    await page.waitForURL('**/en/exhibit/02/?hall=11#evidence');
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    await click('.origin');
    assert.equal(page.url(), home + 'en/hall/11/');
    await page.goBack();
    assert.equal(page.url(), home + 'en/exhibit/02/?hall=11#evidence');
    await page.goForward();
    assert.equal(page.url(), home + 'en/hall/11/');
    await visit('hall/01/');
    await click('[data-card="02"]');
    await click('.origin');
    assert.equal(page.url(), home + 'hall/01/');
  });
  await run('Search isolation', async () => {
    await visit();
    await click('#find');
    await page.fill('#query', 'Bekesy');
    await page.locator('#results a[href*="exhibit/13/"]').waitFor();
    await page.fill('#query', '2150');
    assert.equal(await page.locator('#results a').count(), 0);
    await visit('future/');
    await click('#find');
    await page.fill('#query', '2150');
    await page.locator('#results a[href*="#f01"]').waitFor();
    await page.fill('#query', 'Békésy');
    assert.equal(await page.locator('#results a').count(), 0);
  });
  await run('Routes, timeline, workshop and context', async () => {
    await visit('routes/');
    await click('a[href*="route=highlights"]');
    for (const i of ['13', '10', '02']) {
      assert.equal(await page.locator('[data-exhibit]').getAttribute('data-exhibit'), i);
      await click('#next');
    }
    await visit('timeline/');
    await page.selectOption('#period', '4');
    assert.equal(await page.locator('.event:visible').count(), 2);
    await page.selectOption('#region', 'GB');
    assert.equal(await page.locator('.event:visible').count(), 0);
    await page.selectOption('#region', 'CN');
    await click('.event:visible');
    await page.locator('#jiahu').waitFor();
    assert.equal(await page.locator('a[href*="/history/people/"]').count(),0);
    await visit('workshop/');
    await page.fill('#filter', 'Békésy');
    assert.equal(await page.locator('[data-card]:visible').count(), 2);
    await click('[data-pen="-1"]');
    assert.equal(await page.textContent('#penout'), '9');
    await visit('exhibit/05/');
    await page.selectOption('[data-param="0"]', '1');
    await page.locator('#visual img').evaluate((img) => img.decode());
    assert.match(await page.locator('#visual img').getAttribute('src'), /932/);
    await click('#zoom');
    assert.equal(await page.locator('#zoom').getAttribute('aria-pressed'), 'true');
  });
  await run('Touch navigation, static reading and unavailable storage', async () => {
    const touch = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      reducedMotion: 'reduce',
    });
    await touch.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw Error('storage disabled');
        },
      });
    });
    await touch.goto(home);
    await touch.tap('.menu');
    await touch.tap('#primary a[href$="/galleries/"]');
    await touch.tap('.floor a');
    await touch.tap('[data-card="01"]');
    await touch.tap('#save');
    await touch.locator('#status').waitFor();
    await touch.close();
    const plain = await browser.newPage({ javaScriptEnabled: false });
    await plain.goto(home + 'exhibit/13/');
    assert.match(await plain.textContent('#record'), /Karplus/);
    assert.equal(await plain.locator('#sources .ref').count(), 2);
    await plain.close();
  });
  await run('Twenty operations, play/stop/reset', async () => {
    for (let i = 1; i <= 20; i++) {
      const id = String(i).padStart(2, '0');
      await visit('exhibit/' + id + '/');
      const start = await page.textContent('#reading');
      await page.locator('[data-param]').evaluateAll((els) =>
        els.forEach((el) => {
          el.value = el.tagName === 'SELECT' ? String(el.options.length - 1) : el.max;
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }),
      );
      if (await page.locator('#play').count()) {
        await click('#play');
        await click('[data-stop]');
        assert.equal(await page.textContent('#status'), '', 'audio ' + id);
      }
      if (i === 11) {
        for (const side of [1, -1, -1, 1, 1, -1]) await click('[data-answer="' + side + '"]');
        assert.match(await page.textContent('#reading'), /6 \/ 6/);
      }
      if (i === 14) await click('#swap');
      await click('#reset');
      assert.equal(await page.textContent('#reading'), start, 'reset ' + id);
      assert.ok((await page.locator('#sources .ref').count()) > 0);
    }
  });
  await run('Keyboard, projection, postcard', async () => {
    await visit('exhibit/10/');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.locator('#teach').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#reveal').evaluate((e) => e.open), false);
    await click('#reveal summary');
    await click('#screen');
    await page.waitForFunction(() => !!document.fullscreenElement);
    await click('#screen');
    await page.waitForFunction(() => !document.fullscreenElement);
    await click('#teach');
    const download = page.waitForEvent('download');
    await click('#postcard');
    await (await download).saveAs(dest + '/postcard.png');
  });
  await run('Collection and kiosk expiry', async () => {
    await visit('exhibit/13/');
    await click('#save');
    await visit('passport/');
    await click('#saved');
    assert.equal(await page.locator('[data-stamp]:visible').count(), 1);
    await click('#kiosk');
    await page.waitForURL(home);
    await page.clock.install();
    await visit('exhibit/02/');
    await page.clock.fastForward(181000);
    await page.waitForURL(home);
    await visit('passport/');
    assert.match(await page.textContent('#count'), /^0 /);
    await click('#exit');
    await page.waitForURL(home);
    await visit('passport/');
    assert.match(await page.textContent('#count'), /^20 /);
    await click('#saved');
    assert.equal(await page.locator('[data-stamp]:visible').count(), 1);
  });
  await run('Keyboard-only highlights, silent from start to exit', async () => {
    const silent = await browser.newPage({ reducedMotion: 'reduce' });
    silent.setDefaultTimeout(5000);
    try {
      await silent.addInitScript(() => {
        HTMLMediaElement.prototype.play = AudioBufferSourceNode.prototype.start = () => {
          sessionStorage.setItem('unexpected-play', '1');
          throw new Error('Unrequested sound');
        };
      });
      const enter = async (selector, url) => {
        for (let n = 0; n < 100; n++) {
          await silent.keyboard.press('Tab');
          if (await silent.evaluate((s) => document.activeElement.matches(s), selector)) {
            await silent.keyboard.press('Enter');
            await silent.waitForURL(url);
            return;
          }
        }
        assert.fail('Not reachable with Tab: ' + selector);
      };
      await silent.goto(home + 'routes/');
      const stop = (id) => home + 'exhibit/' + id + '/?route=highlights';
      await enter('a[href*="route=highlights"]', stop('13'));
      await enter('#next', stop('10'));
      await enter('#next', stop('02'));
      await enter('#next', home + 'routes/');
      assert.equal(await silent.evaluate(() => sessionStorage.getItem('unexpected-play')), null);
    } finally {
      await silent.close();
    }
  });
  await run('Unavailable index, Web Audio and recordings', async () => {
    const offline = await browser.newPage();
    offline.setDefaultTimeout(5500);
    try {
      await offline.route('**/history-data/*.json', (r) => r.abort());
      await offline.route('**/*.wav', (r) => r.abort());
      await offline.addInitScript(() => {
        window.AudioContext = undefined;
      });
      await offline.goto(home);
      await offline.click('#find');
      await offline
        .locator('#results')
        .filter({ hasText: /索引暂不可用/ })
        .waitFor();
      await offline.goto(home + 'exhibit/10/');
      await offline.click('#play');
      await offline
        .locator('#status')
        .filter({ hasText: /音频不可用/ })
        .waitFor();
      assert.ok((await offline.textContent('#reading')).trim().length);
      await offline.goto(home + 'future/');
      await offline.locator('#last [data-audio]').first().click();
      await offline
        .locator('#status')
        .filter({ hasText: /未能播放/ })
        .waitFor();
      assert.equal(await offline.locator('#last article p').count(), 6);
    } finally {
      await offline.close();
    }
  });
  await run('Fiction controls and media', async () => {
    await visit('century/');
    assert.equal(await page.locator('footer,.mast').count(), 0);
    await click('.door');
    for (const b of await page.locator('[data-choice="1"]').all()) await b.click();
    assert.equal(await page.locator('[data-consequence="1"]:visible').count(), 5);
    await page.evaluate(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        window.lastTrack = this;
        return play.call(this);
      };
    });
    for (const b of await page.locator('#last [data-audio]').all()) {
      await b.click();
      await page.waitForFunction(() => window.lastTrack?.currentTime > 0);
      await click('#last [data-stop]');
      assert.equal(await page.evaluate(() => window.lastTrack.paused), true);
    }
    await click('#last [data-audio]');
    await click('#last [data-stop]');
    assert.equal(await page.textContent('#status'), '');
  });
  await run('Archive rail, count and deep links', async () => {
    await visit();
    assert.deepEqual(await page.locator('.inventory b').allTextContents(), [counts[0],20,counts[2],counts[3]].map(String));
    await click('.inventory a');
    await page.check('#only-events');
    assert.equal(await page.locator('.event:visible').count(), counts[0]);
    await page.selectOption('#timeline-hall', '05');
    await page.fill('#timeline-word', 'Zwicker 1964');
    assert.equal(await page.locator('.event:visible').count(), 1);
    await click('#view-rail');
    await shot('timeline-filter');
    await click('.event:visible');
    await page.waitForURL('**/hall/05/#record-zwicker-after1964');
    await click('#record-zwicker-after1964 a[href*="/workshop/"]');
    await click('#study-zwicker-after1964 summary');
    await page.locator('#study-zwicker-after1964 .caution').waitFor();
    await shot('classic-study');
    await click('#switch');
    await page.waitForURL('**/en/workshop/#study-zwicker-after1964');
    await click('#study-zwicker-after1964 a[href*="/hall/"]');
    await page.waitForURL('**/en/hall/05/#record-zwicker-after1964');
    assert.equal(await page.locator('#record-zwicker-after1964 a[href*="/people/"]').count(),0);
  });
  await run('Review notice and independent archive search', async () => {
    await visit();
    assert(await page.locator('[data-review-notice]').isVisible());
    assert.match(await page.locator('[data-review-notice]').innerText(),/AI 整理，暂未专业审核，仅供了解参考/);
    await click('#find');
    await page.fill('#query', 'Sonotone 1010');
    await click('#results a[href$="#device-a-sonotone1010"]');
    await page.locator('#device-a-sonotone1010').waitFor();
    await click('#find');
    await page.fill('#query', '重新适应耳廓');
    await click('#results a[href$="#study-binaural-hearing-training"]');
    await page.waitForURL('**/workshop/#study-binaural-hearing-training');
    await visit('future/');
    await click('#find');
    await page.fill('#query', 'Sonotone');
    await page
      .locator('#results')
      .filter({ hasText: /没有匹配/ })
      .waitFor();
  });
  await run('Instrument comparison, filters, keyboard and static archive', async () => {
    await visit('workshop/#instruments');
    await page.fill('[data-lookup="instruments"]', 'Sonotone');
    await page.selectOption('[data-narrow="instruments"]', '10');
    assert.equal(await page.locator('[data-entry="instruments"]:visible').count(), 3);
    await click('#device-a-sonotone400 button');
    await page.locator('#device-a-sonotone1010 button').press('Enter');
    assert.equal(await page.locator('#pair-view article').count(), 2);
    await shot('comparison');
    await click('#clear-pair');
    await click('[data-clear="instruments"]');
    assert.equal(await page.locator('[data-entry="instruments"]:visible').count(), counts[2]);
    await page.fill('[data-lookup="experiments"]', 'Warren');
    await page.locator('#study-ai-warren summary').press('Enter');
    await page.locator('#study-ai-warren .caution').waitFor();
    const plain = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
      await plain.goto(home + 'en/workshop/#study-ai-warren');
      await plain.click('#study-ai-warren summary');
      await plain.locator('#study-ai-warren .caution').waitFor();
      await plain.screenshot({ path: dest + '/study-390-static.png' });
    } finally {
      await plain.close();
    }
  });
  await run('Every route at mobile width', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const lang of ['', 'en/'])
      for (const slug of paths) {
        const path = lang + slug + (slug ? '/' : '');
        await visit(path);
        await checkWidth(path);
        assert(await page.locator('[data-review-notice]').isVisible());
        assert.equal(await page.locator('h1').count(), 1, path);
      }
  });
} finally {
  await browser.close();
  await writeFile(
    dest + '/results.json',
    JSON.stringify({ site, ran, issues, optional: [...optional] }, null, 2),
  );
}
console.log(JSON.stringify(issues).slice(0, 1400));
assert.equal(issues.length, 0);
