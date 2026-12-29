// Optional browser acceptance for all exported lab pages. Uses the same local preview as history-browser.
import { createRequire } from 'node:module';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { labs } from '../src/lib/history-labs/index.ts';
import { initial } from '../src/lib/history-labs/core.ts';
import { describe, csv } from '../src/lib/history-labs/view.ts';
const { chromium } = createRequire(import.meta.url)('playwright');
const root =
  'http://127.0.0.1:' +
  (process.env.HISTORY_PORT || '4351') +
  (process.env.BASE_PATH || '/n3-hearingpedia').replace(/\/$/, '') +
  '/';
const dest = 'artifacts/hearing-history/labs/' + (process.env.BASE_PATH ? 'alternate' : 'main');
await mkdir(dest, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.HISTORY_CHROME || undefined,
});
const checks = [],
  issues = [],
  signals = [];
const home = root + 'history/';
const shots = [
  'comp-carr-1990',
  'miller-1955',
  'ai-warren',
  'temporal-resolution-speech',
  'binaural-hearing-training',
  'inner-hair-cell-liberman',
  'speech-saffran-1996',
];
async function visit(p, path) {
  const res = await p.goto(home + path);
  assert.equal(res.status(), 200, path);
  await p.waitForSelector('[data-live=true]');
}
async function width(p, label) {
  const size = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(size <= 1, label + ' overflow ' + size);
}
try {
  for (const L of [0, 1]) {
    const lang = L ? 'en/' : '';
    const p = await browser.newPage({
      viewport: L ? { width: 390, height: 844 } : { width: 1440, height: 960 },
      hasTouch: !!L,
      reducedMotion: 'reduce',
    });
    p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => issues.push([p.url(), e.message]));
    p.on('response', (r) => {
      if (r.status() >= 400) issues.push([r.url(), r.status()]);
    });
    await p.route('**/*', (r) => (r.request().url().startsWith(root) ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.playlog = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.playlog.push({
          frames: this.buffer.length,
          rate: this.buffer.sampleRate,
          channels: this.buffer.numberOfChannels,
        });
        return start.apply(this, args);
      };
    });
    for (const m of labs) {
      const id = lang + 'lab/' + m.key + '/';
      await visit(p, id);
      assert.equal(await p.locator('[data-param]').count(), m.controls.length);
      assert.equal(await p.locator('#lab-ref').textContent(), describe(m, initial(m, 'a'), L));
      assert.equal(await p.evaluate(() => window.playlog.length), 0);
      await width(p, id);
      const capture = async () =>
        p.evaluate(() => [
          document.querySelector('#live-graph').innerHTML,
          document.querySelector('#lab-metrics').innerText,
        ]);
      const start = await capture();
      if (shots.includes(m.key)) {
        await p
          .locator('.lab-bench')
          .screenshot({
            path: dest + '/' + (L ? 'mobile-' : 'desktop-') + m.key + '.png',
            animations: 'disabled',
          });
      }
      await p.locator('#lab-swap').click();
      assert.equal(await p.locator('#lab-ref').textContent(), describe(m, initial(m, 'b'), L));
      assert.notDeepEqual(await capture(), start, id + ' swap');
      await p.locator('#lab-reset').click();
      assert.deepEqual(await capture(), start, id + ' reset');
      await p.locator('#lab-pin').click();
      assert.equal(await p.locator('#lab-ref').textContent(), describe(m, initial(m, 'b'), L));
      for (const [i, c] of m.controls.entries()) {
        const el = p.locator('#par-' + i);
        const next = c.b === c.max ? c.min : c.max;
        if (c.options) await el.selectOption(String(next));
        else await el.press(next === c.max ? 'End' : 'Home');
        assert.equal(+(await el.inputValue()), next, id + ' control ' + i);
      }
      assert.notDeepEqual(await capture(), start, id + ' controls');
      await p.locator('#lab-probe').press('Home');
      assert.equal(await p.locator('#lab-probe').inputValue(), '0');
      await p.locator('#lab-cover').click();
      assert(await p.locator('#lab-visual').isHidden());
      assert(await p.locator('#evidence').isHidden());
      await p.locator('#lab-uncover').click();
      await p.locator('#data summary').click();
      assert.equal(await p.locator('#data tbody tr').count(), m.run(initial(m, 'b')).series.length);
      await width(p, id + ' data');
      await p.locator('#data summary').click();
      await p.locator('#lab-reset').click();
      if (m.audio && !L) {
        const play = async (side) => {
          const n = await p.evaluate(() => window.playlog.length);
          await p.locator('[data-hear="' + side + '"]').click();
          await p.waitForFunction((count) => window.playlog.length > count, n);
        };
        await play('a');
        await play('b');
        await p.locator('#lab-stop').click();
        assert.equal(await p.locator('[data-hear][aria-pressed=true]').count(), 0);
        if (m.audio === 'speech') await play('original');
        await p.locator('#lab-reset').click();
        const log = await p.evaluate(() => window.playlog);
        assert(log.every((x) => x.rate === 16000 && x.frames >= 1600));
        signals.push({ id, log });
      }
      checks.push(id);
      if (checks.length % 6 === 0) console.log(checks.length, id);
    }
    if (!L) {
      await visit(p, 'lab/comp-carr-1990/');
      await p.locator('#par-0').press('End');
      await p.locator('#lab-pin').press('Enter');
      await p.locator('#par-0').press('Home');
      await p.locator('#switch').click();
      await p.waitForURL('**/en/lab/comp-carr-1990/**');
      await p.reload();
      await p.waitForSelector('[data-live=true]');
      assert.equal(await p.locator('#par-0').inputValue(), '-150');
      assert.match(await p.locator('#lab-ref').innerText(), /150 µs/);
      await p.locator('#lab-full').click();
      await p.waitForFunction(() => !!document.fullscreenElement);
      await p.locator('#lab-full').click();
      await p.waitForFunction(() => !document.fullscreenElement);
      await p.locator('#data summary').click();
      const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#lab-export').click()]);
      const text = await readFile(await download.path(), 'utf8');
      // Different V8 builds differ by a few ulps on cos(). Check every value
      // to 1e-12, while requiring all column names and settings to match exactly.
      const cells = (s) => s.replace(/^\uFEFF/, '').split(/"\r\n"|"\,"/);
      const actual = cells(text),
        expected = cells(csv(labs[21], [150, 5000], [-150, 5000], 1));
      assert.equal(actual.length, expected.length);
      expected.forEach((x, i) => {
        if (x !== actual[i])
          assert(
            x.length && actual[i].length && Math.abs(Number(x) - Number(actual[i])) < 1e-12,
            'CSV field ' + i,
          );
      });
      await p.goto(home + 'workshop/#experiments');
      assert.equal(await p.locator('[data-open-lab]').count(), 36);
      await p.locator('#study-ai-warren [data-open-lab]').click();
      await p.waitForSelector('[data-lab=ai-warren]');
      await p.locator('[data-hear=b]').click();
      await p.waitForFunction(() => window.playlog.length > 0);
      await p.waitForFunction(() => document.querySelector('#lab-sound').textContent.includes('完毕'));
      await p.locator('#find').click();
      await p.fill('#query', '实时仿真 Zwicker');
      await p.locator('#results a[href*="lab/zwicker-after1964"]').click();
      await p.waitForSelector('[data-lab=zwicker-after1964]');
    } else {
      await p.locator('#lab-pin').tap();
      await p.locator('#lab-reset').tap();
    }
    await p.close();
  }
  const plain = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  await plain.goto(home + 'lab/ai-warren/');
  assert(await plain.locator('#lab-fallback').isVisible());
  assert(await plain.locator('#live-graph').isVisible());
  await plain.locator('#data summary').press('Enter');
  assert(await plain.locator('tbody tr').first().isVisible());
  await width(plain, 'static');
  await plain.close();
  const offline = await browser.newPage();
  await offline.route('**/mandarin.wav', (r) => r.abort());
  await visit(offline, 'lab/temporal-resolution-speech/');
  await offline.locator('[data-hear=b]').click();
  await offline
    .locator('#lab-sound')
    .filter({ hasText: /无法播放/ })
    .waitFor({ timeout: 5000 });
  await offline.locator('#par-0').press('End');
  assert.equal(await offline.locator('#par-0').inputValue(), '12');
  await offline.close();
  assert.equal(checks.length, 72);
  assert.equal(signals.length, 11);
  assert.deepEqual(issues, []);
  console.log(
    'OK',
    checks.length,
    'pages',
    signals.length,
    'audio models, static, download, locale, reload, fullscreen, touch, audio failure',
  );
} finally {
  await browser.close();
  await writeFile(dest + '/checks.json', JSON.stringify({ root, checks, signals, issues }, null, 2));
}
