// Join two independent production builds and the original static render files.
// Run only after both browser suites have written passing results.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { models, fmt } from '../src/lib/history-instruments/models.ts';
const report = await Promise.all(
  ['main', 'alternate'].map(async (name) => {
    const { results, issues, root } = JSON.parse(
      await readFile('artifacts/hearing-history/models/' + name + '/results.json', 'utf8'),
    );
    assert.equal(issues.length, 0);
    assert.equal(results.length, 116);
    return { root, results };
  }),
);
assert.notEqual(report[0].root, report[1].root);
const table = [
  [
    '馆藏 ID',
    '调节项',
    '初值',
    '对照输入',
    '初始预期',
    '对照预期',
    '默认中文实读',
    '默认英文实读',
    '备用中文实读',
    '备用英文实读',
    '四页图像变化及复位',
    '装配 WebP SHA256',
    '拆分 WebP SHA256',
  ],
];
for (const m of models) {
  const values = [];
  for (const { results } of report)
    for (const lang of ['zh', 'en']) {
      const row = results.find((r) => r.key === m.key && r.lang === lang);
      assert(row?.reset && row.width <= 1);
      assert(
        row.base !== row.changed &&
          row.changed !== row.exploded &&
          row.exploded !== row.section &&
          row.rotation !== row.base &&
          row.rotation !== row.zoom,
      );
      assert.deepEqual(row.parts, ['true', 'true', 'true']);
      assert.equal(row.initial, fmt(m.compute(m.start)));
      assert.equal(row.value, fmt(m.compute(m.other)));
      values.push('y = ' + row.initial + ' → ' + row.value + ' ' + m.unit);
    }
  const hashes = await Promise.all(
    ['', '-open'].map(async (suffix) => {
      const file = 'history/models/' + m.key + suffix + '.webp';
      const bytes = await readFile('public/' + file);
      for (const out of ['dist', 'artifacts/hearing-history/alternate'])
        assert(bytes.equals(await readFile(out + '/' + file)), out + '/' + file);
      return createHash('sha256').update(bytes).digest('hex');
    }),
  );
  assert.notEqual(hashes[0], hashes[1]);
  table.push([
    'device-' + m.key,
    m.knob.split('|')[0],
    ...[m.start, m.other].map((x) => 'x = ' + x + m.suffix),
    ...[m.start, m.other].map((x) => 'y = ' + fmt(m.compute(x)) + ' ' + m.unit),
    ...values,
    '通过',
    ...hashes,
  ]);
}
const result =
  '\uFEFF' +
  table.map((row) => row.map((c) => '"' + c.replaceAll('"', '""') + '"').join(',')).join('\r\n') +
  '\r\n';
await writeFile('artifacts/hearing-history/models/model-checks.csv', result);
console.log(
  'Verified',
  models.length,
  'paired readings and renders across',
  report.map((r) => r.root),
);
