import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkArchive } from './verify-history.mjs';
import { pieces, regions } from '../src/data/history/catalog.ts';
import { references } from '../src/data/references.ts';
import {
  counts,
  timeline,
  countedEvents,
  backgroundKeys,
  peopleNames,
  notes,
} from '../src/data/history/chronology.ts';
import {
  additions,
  devices,
  studies,
  personId,
  recordPath,
  evidence,
} from '../src/data/history/archive.ts';

test('Four independently deduplicated inventories meet the expansion targets', () => {
  const sizes = [countedEvents, peopleNames, devices, studies].map((list) => list.length);
  assert.deepEqual(sizes, [...counts]);
  for (const [i, min] of [200, 100, 50, 30].entries()) assert.ok(sizes[i] >= min);
  assert.equal(timeline.length, countedEvents.length + backgroundKeys.size);
  assert.equal(countedEvents.filter((r) => ['entry-12', 'entry-13'].includes(r.key)).length, 1);
  assert.equal(countedEvents.filter((r) => r.key === 'entry-02').length, 1);
  assert(!timeline.some((r) => r.key === 'entry-08'));
  assert.equal(new Set(additions.map(recordPath)).size, additions.length);
  assert(timeline.every((r, i) => r.year && r.until <= 2000 && (!i || timeline[i - 1].year <= r.year)));
});
test('Bibliography keys, source dates and identifiers are cross-checked with Hearingpedia', () => {
  const citations = Object.fromEntries(
    Object.entries(references).map(([id, ref]) => [id.toLowerCase(), ref]),
  );
  for (const r of additions) {
    assert(regions[r.region] && evidence[r.access]);
    if (['school', 'design'].includes(r.kind)) continue;
    const source = citations[r.key.slice(7)];
    assert(source, r.key);
    assert.equal(r.year, Number.parseInt(source.year, 10), r.key);
    assert.equal(r.doi.toLowerCase(), (source.doi || '').toLowerCase(), r.key);
    if (r.pmid && /pubmed\.ncbi\.nlm\.nih\.gov\/\d+/.test(source.url))
      assert.equal(new URL(source.url).pathname.split('/')[1], r.pmid, r.key);
  }
  const range = additions.find((r) => r.key === 'record-blauert-median');
  assert.deepEqual([range.year, range.until], [1969, 1970]);
});
test('Bylines have supporting records and stable identifiers. Aliases converge', () => {
  assert.equal(new Set(peopleNames.map(personId)).size, peopleNames.length);
  for (const n of peopleNames)
    assert(
      [...pieces, ...notes, ...additions].some((m) => m.people.includes(n)),
      n,
    );
  for (const name of ['赵元任 · Y. R. Chao', 'Eberhard Zwicker', 'Georg von Békésy', 'B. C. Moore'])
    assert(additions.filter(row=>row.people.includes(name)).length >= 2, name);
  assert.equal(peopleNames.filter((n) => /Chao|Zhao Yuanren|赵元任/.test(n)).length, 1);
  assert.equal(peopleNames.filter((n) => n.includes('Liberman')).length, 2);
});
test('No split experiments, aliases of equipment or unverified clinical stimuli', () => {
  assert.equal(new Set(studies.map((m) => m.doi)).size, studies.length);
  assert.equal(new Set(devices.map((d) => d.key)).size, devices.length);
  assert.equal(devices.filter((d) => d.version.includes('134-B')).length, 1);
  const signal = devices.find((d) => d.key === 'device-cn2033');
  assert.equal(signal.referenceYear, 1986);
  assert.equal(
    timeline.some((m) => m.year === 2033),
    false,
  );
  assert.equal(studies.filter((m) => m.key === 'record-ai-warren').length, 1);
});
test('Reject re-keyed studies and objects, broken evidence and incomplete translations', () => {
  const trial = studies[0],
    device = devices[0];
  assert.throws(() => checkArchive([trial, { ...trial, key: 'record-alias' }]), /work duplicate/);
  assert.throws(() => checkArchive([], [device, { ...device, key: 'another-key' }]), /version duplicate/);
  assert.throws(() => checkArchive([{ ...trial, locator: '' }]), /citation/);
  assert.throws(() => checkArchive([{ ...trial, year: 2101, until: 2101 }]), /year/);
  assert.throws(() => checkArchive([{ ...trial, access: 'bib' }]), /experimental evidence/);
  assert.throws(
    () => checkArchive([{ ...trial, experiment: { ...trial.experiment, limit: ['说明', ''] } }]),
    /bilingual/,
  );
  assert.throws(() => checkArchive([], [{ ...device, referenceYear: 2001 }]), /catalogue/);
});
