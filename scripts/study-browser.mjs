// Run against the static preview. All answers here are automated test strings, never data.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { headers } from '../src/museum/protocol.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const url = (process.env.MUSEUM_PREVIEW || 'http://127.0.0.1:4321/n3-hearingpedia/') + 'museum/study/';
const out = 'artifacts/study-qa/';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: ['--mute-audio'],
});
const issues = [];
async function test(scope, lang, count) {
  const mobile = lang === 'en';
  const p = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: mobile,
  });
  p.on('dialog', (d) => d.accept());
  p.on('pageerror', (err) => issues.push(err.stack));
  p.on('response', (r) => {
    if (r.status() >= 400) issues.push(r.url());
  });
  p.on('console', (c) => {
    if (c.type() === 'error') issues.push(c.text());
  });
  const snap = async (name) => {
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name);
    await p.screenshot({ path: out + scope + '-' + name + '.jpg', quality: 84, fullPage: true });
  };
  const btn = (id) => p.locator('#' + id);
  const click = (id) => btn(id).click();
  await p.goto(url + '?item=' + scope + '&lang=' + lang);
  await p.waitForFunction(() => document.querySelector('#session').value);
  assert.equal(await btn('scope').inputValue(), scope);
  assert.ok(await btn('seed').isHidden());
  if (scope !== 'all') {
    await p.locator('#advanced > summary').click();
    await btn('design').selectOption('paired');
    await btn('language').selectOption('both');
    const local = 'artifacts/phase2/T99.n3av';
    if (scope === 'av' && existsSync(local)) {
      await p.locator('#packs summary').click();
      await btn('local').setInputFiles(local);
      await p.waitForFunction(() => document.getElementById('loaded').textContent.includes('T99'));
      await btn('permission').check();
      count += 4;
    }
  }
  await snap('setup');
  assert.equal(parseInt(await btn('plan').textContent()), count);
  await btn('checked').check();
  await click('handoff');
  assert.ok(await btn('alert').textContent());
  for (const ear of ['left', 'right']) {
    await p.locator('[data-ear=' + ear + ']').click();
    await p.waitForFunction(() => document.querySelector('.halt').disabled);
  }
  await click('handoff');
  await snap('agree');
  await btn('agree').check();
  await click('begin');
  assert.equal(p.url(), url);
  let checked = false;
  for (let i = 0; i < count; i++) {
    if (await btn('pause').isVisible()) await click('resume');
    assert.equal(await btn('setup').isVisible(), false);
    assert.equal(await btn('reply').isEnabled(), false);
    await click('run');
    if (i === 0 && scope === 'speech') {
      await p.waitForTimeout(450);
      await p.keyboard.press('Escape');
      await click('run');
    }
    if (i === 0) {
      await p.waitForTimeout(680);
      await snap('run');
    }
    if (scope === 'av' && !checked && (await btn('visual').isVisible())) {
      await p.waitForTimeout(710);
      if (
        await btn('visual').evaluate((c) =>
          c
            .getContext('2d')
            .getImageData(0, 0, c.width, c.height)
            .data.some((v, i) => i % 4 === 0 && v > 100),
        )
      ) {
        checked = true;
        await snap('mouth');
      }
    }
    await p.waitForFunction(() => !document.querySelector('#reply').disabled, null, { timeout: 45000 });
    assert.ok(await btn('run').isDisabled());
    if (i === 1) await click('unsure');
    else {
      await btn('reply').fill('=QA, "测试"');
      await click('lock');
    }
    await btn('confidence').selectOption('3');
    if (await btn('quality').isVisible()) {
      await btn('first').selectOption('2');
      await btn('last').selectOption('?');
      await snap('rating');
    }
    await click('next');
    console.log(scope, i + 1);
  }
  await snap('end');
  const download = async (kind) => {
    const [file] = await Promise.all([p.waitForEvent('download'), click(kind)]);
    return readFileSync(await file.path(), 'utf8');
  };
  const data = JSON.parse(await download('json')),
    csv = await download('csv');
  const masked = await download('coding');
  assert.equal(masked.trim().split('\n')[0].trim(), 'session,trial,response');
  assert.ok(masked.includes("'=QA,") && !masked.includes('condition'));
  assert.equal(data.rows.length, count);
  assert.equal(data.stopType, 'normal');
  for (const row of data.rows) {
    const planned = data.plan[row.trial - 1];
    assert.equal(row.parameter, planned.parameter ?? '');
    if (planned.parameter === null) assert.equal(row.unit, '');
  }
  assert.deepEqual(Object.keys(data.rows[0]), headers);
  assert.equal(new Set(data.rows.map((r) => r.item)).size, scope === 'all' ? 23 : scope === 'speech' ? 5 : 1);
  assert.equal(data.rows[1].status, 'unsure');
  assert.ok(data.rows.every((r) => r.rate_hz > 0 && r.seconds > 0 && r.confidence === '3'));
  assert.ok(csv.includes("'=QA,") && csv.includes(headers.join(',')));
  if (scope === 'av') {
    assert.ok(checked);
    assert.equal(new Set(data.rows.map((r) => r.mode)).size, 4);
  }
  if (scope === 'speech') assert.ok(data.rows[0].interruptions >= 1);
  await p.locator('#end [data-discard]').click();
  await btn('setup').waitFor();
  await p.close();
}
try {
  await Promise.all([test('all', 'zh', 23), test('av', 'en', 12), test('speech', 'en', 20)]);
  assert.deepEqual(issues, []);
  console.log('All studies completed and both export formats verified.');
} finally {
  console.log(issues);
  await browser.close();
}
