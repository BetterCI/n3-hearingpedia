import { readFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { pieces, regions, pair } from '../src/data/history/catalog.ts';
import { reviewNotice, halls, paths, recordings, future, debates, routes, suffix } from '../src/data/history/guide.ts';
import {
  originalTimeline,
  timeline,
  peopleNames,
  notes,
  countedEvents,
  counts,
} from '../src/data/history/chronology.ts';
import {
  additions,
  devices,
  studies,
  personId,
  recordPath,
  studyPath,
  labPath,
  evidence,
  kinds,
} from '../src/data/history/archive.ts';
import { models, modelPath } from '../src/lib/history-instruments/models.ts';
import { labs } from '../src/lib/history-labs/index.ts';
import { tasks, bellNames, soundIds } from '../src/data/history/tasks.ts';

export function area(y, fiction = false) {
  if (!Number.isInteger(y) || y === 0) return 'unknown';
  if (y >= 2001 && y <= 2100) return 'gap';
  return fiction ? (y >= 2101 ? 'future' : 'invalid') : y <= 2000 ? 'history' : 'invalid';
}
export function checkPiece(p) {
  const id = p.id;
  for (const [key, v] of Object.entries({
    title: p.title,
    date: p.date,
    question: p.question,
    observation: p.observation,
    result: p.result,
    limit: p.limit,
  })) {
    assert(v?.length === 2 && v.every((s) => s?.trim()), id + ' missing translation: ' + key);
    if (key !== 'limit')
      assert(
        !v.some((s) => /\b(?:20(?:0[1-9]|[1-9]\d)|21\d\d|2[2-9]\d\d|3000)\b/.test(s)),
        id + ' anachronism: ' + key,
      );
  }
  assert(p.halls.length > 0 && p.halls.every((h) => halls[h - 1]), id + ' hall');
  assert(p.sources?.length, id + ' missing source');
  p.sources.forEach(([who, at, url, scope], i) => {
    assert(who && at && url.startsWith('https://') && pair(scope).length === 2, id + ' source ' + i);
  });
  assert(
    p.year === 0
      ? p.id === '08'
      : area(p.year) === 'history' && area(p.until) === 'history' && p.year <= p.until,
    id + ' date',
  );
  assert(/^[ABCD-]{4}$/.test(p.grades), id + ' grades');
  assert.equal(p.grades[3] !== '-', soundIds.includes(+id), id + ' sound grade and playback disagree');
  assert(regions[p.region] && tasks[+id], id + ' place or interaction');
}
export function checkMedia(r) {
  assert(
    r.author &&
      r.link.startsWith('https://') &&
      ['PD', 'CC0', 'by-sa/4.0', 'by/3.0', 'by-sa/3.0'].includes(r.licence) &&
      r.rights.startsWith('https://creativecommons.org/'),
    r.id + ' missing permission',
  );
}
function unique(items, scope) {
  const seen = new Set();
  for (const id of items) {
    assert(id && !seen.has(id), scope + ' duplicate/missing ' + id);
    seen.add(id);
  }
}
const norm = (s) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{Letter}\d]/gu, '');
function bilingual(text, key) {
  assert(
    text?.length === 2 &&
      text.every((v) => v?.trim()) &&
      /[\u3400-\u9fff]/.test(text[0]) &&
      /[a-z]/i.test(text[1]) &&
      !/[\u3400-\u9fff]/.test(text[1]),
    key + ' bilingual text',
  );
  assert(!text.some((s) => /\b(?:200[1-9]|20[1-9]\d|21\d\d)\b/.test(s)), key + ' outside history');
}
export function checkArchive(records = additions, instruments = devices) {
  const works = records.filter((m) => !['design', 'school'].includes(m.kind));
  unique(
    works.map((m) => norm(m.original)),
    'work',
  );
  unique(
    works.map((m) => m.href),
    'work link',
  );
  for (const field of ['doi', 'pmid'])
    unique(works.map((m) => m[field].toLowerCase()).filter(Boolean), field);
  unique(
    records.map((m) => m.key),
    'record',
  );
  unique(
    records.map((m) => norm(m.title[0])),
    'event label',
  );
  for (const m of records) {
    const key = m.key;
    assert(
      m.authors &&
        m.locator &&
        m.original &&
        m.href.startsWith('https://') &&
        kinds[m.kind] &&
        evidence[m.access],
      key + ' citation',
    );
    assert(/^record-[a-z0-9-]+$/.test(key) && regions[m.region] && halls[m.halls[0] - 1], key + ' route');
    assert(m.year <= m.until && area(m.year) === 'history' && area(m.until) === 'history', key + ' year');
    assert(!m.doi || /^10\.\d{4,9}\/\S+$/i.test(m.doi), key + ' DOI');
    if (m.pmid) assert(m.href === 'https://pubmed.ncbi.nlm.nih.gov/' + m.pmid + '/', key + ' PubMed');
    bilingual(m.title, key);
    bilingual(m.observation, key);
    unique(m.people, key + ' name');
    if (m.associatedDevice)
      assert(
        instruments.some((d) => d.key === m.associatedDevice && d.href === m.href),
        key + ' instrument',
      );
    if (m.experiment) {
      assert(m.kind === 'paper' && ['med', 'cross'].includes(m.access), key + ' experimental evidence');
      bilingual(m.experiment.method, key);
      bilingual(m.experiment.limit, key);
    }
  }
  unique(
    instruments.map((d) => d.key),
    'device',
  );
  unique(
    instruments.map((d) => norm(d.version)),
    'device version',
  );
  unique(
    instruments.map((d) => norm(d.title[1])),
    'device name',
  );
  for (const d of instruments) {
    assert(
      area(d.referenceYear) === 'history' &&
        d.href.startsWith('https://') &&
        d.collection &&
        halls[d.hall - 1],
      d.key + ' catalogue',
    );
    bilingual(d.title, d.key);
    bilingual(d.observation, d.key);
  }
  const experiments = records.filter((r) => r.experiment);
  unique(
    experiments.map((m) => m.experiment.key),
    'study',
  );
  unique(
    experiments.map((m) => norm(m.experiment.method[1])),
    'method',
  );
}
export function validate() {
  assert.equal(pieces.length, 20);
  assert.equal(halls.length, 11);
  assert.equal(future.length, 5);
  assert.equal(recordings.length, 6);
  assert.equal(new Set(bellNames).size, 65);
  const ids = new Set(pieces.map((p) => p.id));
  assert.equal(ids.size, pieces.length);
  for (const p of pieces) checkPiece(p);
  for (const h of halls) assert(h.items.length, h.id);
  assert.equal(new Set(timeline.map((m) => m.key)).size, timeline.length);
  for (const m of originalTimeline)
    assert(
      ids.has(m.id) &&
        area(m.year) === 'history' &&
        area(m.until) === 'history' &&
        m.href.startsWith('https://') &&
        m.ref,
      m.key,
    );
  checkArchive();
  assert.equal(models.length, 58);
  unique(
    models.map((m) => m.key),
    '3D instrument',
  );
  assert.deepEqual(
    models.map((m) => 'device-' + m.key),
    devices.map((d) => d.key),
  );
  assert.equal(labs.length, 36);
  unique(
    labs.map((m) => m.key),
    'simulation',
  );
  assert.deepEqual(new Set(labs.map((m) => 'study-' + m.key)), new Set(studies.map((m) => m.experiment.key)));
  unique(peopleNames.map(personId), 'person');
  unique(
    countedEvents.map((m) => m.key),
    'counted event',
  );
  assert(countedEvents.some((e) => e.key === 'entry-12') && !countedEvents.some((e) => e.key === 'entry-13'));
  assert(
    counts.every((n, i) => n >= [200, 100, 50, 30][i]),
    'expansion minimums: ' + counts.join(', '),
  );
  for (const f of future) assert(f.year === '∞' || area(Number(f.year), true) === 'future');
  for (const r of recordings) checkMedia(r);
  for (const r of routes)
    assert(
      r.order.every((id) => ids.has(id)),
      r.slug,
    );
  assert.deepEqual(new Set(routes.find((r) => r.slug === 'all').order), ids);
  assert.equal(debates.length, 4);
}
export async function verifyHistory(root = resolve('dist')) {
  validate();
  const base = (process.env.BASE_PATH || '/n3-hearingpedia').replace(/\/$/, '');
  const site = process.env.SITE_URL || 'https://betterci.github.io';
  const map = await readFile(join(root, 'sitemap.xml'), 'utf8');
  const history = JSON.parse(await readFile(join(root, 'history-data/history.json'), 'utf8'));
  const stories = JSON.parse(await readFile(join(root, 'history-data/future.json'), 'utf8'));
  assert.equal(stories.length, 6);
  assert(!paths.includes('people'));
  assert(!history.some(r=>r.path.startsWith('people/')));
  assert(!/history\/(?:en\/)?people\//.test(map));
  for(const lang of [0,1]){
    const dir=join(root,suffix(lang));
    assert(!(await readdir(dir)).includes('people'), 'Unreleased people page in '+dir);
  }
  assert(stories.every((r) => r.path.startsWith('future/#')));
  assert.equal(
    history.length,
    pieces.length +
      halls.length +
      notes.length +
      debates.length +
      additions.length +
      devices.length +
      studies.length +
      models.length +
      labs.length,
  );
  unique(
    history.map((r) => r.path),
    'search target',
  );
  const indexed = new Set(history.map((r) => r.path));
  for (const target of [
    ...additions.map(recordPath),
    ...devices.map((d) => studyPath(d.key)),
    ...models.map((m) => modelPath(m.key) + '/'),
    ...studies.map((m) => studyPath(m.experiment.key)),
    ...studies.map((m) => labPath(m.experiment.key) + '/'),
  ])
    assert(indexed.has(target), target + ' missing from archive index');
  assert(!history.some((r) => /future|century/.test(r.path) || /2150|2300|2500|3000|未来想象/.test(r.body)));
  for (const l of [0, 1])
    for (const path of paths) {
      const rel = suffix(l, path);
      const html = await readFile(join(root, rel, 'index.html'), 'utf8');
      assert(!/history\/(?:en\/)?people\/|data-entry="persons"/.test(html),rel+' draft link');
      assert(html.includes('data-review-notice') && html.includes('>'+reviewNotice[l]+'</div>') &&
        html.includes('name="description" content="'+reviewNotice[l]) &&
        html.includes('property="og:description" content="'+reviewNotice[l]), rel+' review notice');
      const canonical = new URL(base + '/' + rel + '/', site).href;
      assert(
        map.includes('<loc>' + canonical + '</loc>') &&
          html.includes('rel="canonical" href="' + canonical + '"'),
        rel + ' canonical',
      );
      assert(
        html.includes('lang="' + (l ? 'en' : 'zh-CN') + '"') &&
          html.includes('data-pagefind-ignore') &&
          !html.includes('data-pagefind-body'),
        rel + ' language/index',
      );
      assert.equal((html.match(/<h1[ >]/g) || []).length, 1, rel + ' title');
      for (const attr of html.matchAll(/(?:src|href|data-index|data-asset|data-base)="(\/[^"]*)"/g))
        assert(attr[1].startsWith(base + '/'), rel + ' path ' + attr[1]);
      if (path === 'century')
        assert(
          !/<footer|<img|<nav|<audio|<article|<aside/.test(html) &&
            html.includes('这个世纪尚未结束，而我们都是当事人。') &&
            html.includes('This century is still unfolding'),
          rel,
        );
      if (path === 'future') assert(html.includes('class="fiction"') && html.includes('id="last"'), rel);
      if (path.startsWith('instrument/')) {
        const d = devices.find((x) => modelPath(x.key) === path);
        assert(
          d &&
            html.includes('data-model="' + d.key.slice(7) + '"') &&
            html.includes(d.href.replaceAll('&', '&amp;')),
          rel + ' object source',
        );
        for (const token of [
          'data-object',
          'id="evidence"',
          'id="setting"',
          'id="comparison"',
          'data:image/png;base64,',
          'workshop/#' + d.key,
        ]) {
          assert(html.includes(token), rel + ' ' + token);
        }
        assert.equal((html.match(/data-part="/g) || []).length, 3, rel);
        for (const state of ['', '-open']) {
          const still = 'history/models/' + d.key.slice(7) + state + '.webp';
          assert(html.includes(base + '/' + still), rel + ' ' + still);
          const bytes = await readFile(join(root, still));
          assert(bytes.length > 1000 && bytes.toString('ascii', 8, 12) === 'WEBP', still);
        }
      }
      if (path.startsWith('lab/')) {
        const study = studies.find((m) => labPath(m.experiment.key) === path);
        assert(
          study &&
            html.includes('data-lab="' + path.slice(4) + '"') &&
            html.includes(study.href.replaceAll('&', '&amp;')),
          rel + ' study source',
        );
        assert(
          html.includes('id="live-graph"') &&
            html.includes('id="data"') &&
            html.includes('id="evidence"') &&
            html.includes('data:image/png;base64,'),
          rel + ' static comparison',
        );
        assert(
          html.includes('workshop/#' + study.experiment.key) && html.includes(recordPath(study)),
          rel + ' archive links',
        );
      }
      if (path.startsWith('exhibit/')) {
        assert(
          html.includes('id="evidence"') &&
            html.includes('id="sources"') &&
            html.includes('data:image/png;base64,'),
          rel,
        );
        const id = path.slice(-2);
        assert(
          history.some((r) => r.path === path + '/'),
          rel + ' not searchable',
        );
        assert(
          (
            await readFile(
              join(root, 'concepts', pieces.find((p) => p.id === id).concept, 'index.html'),
              'utf8',
            )
          ).includes(base + '/history/exhibit/' + id + '/'),
          rel + ' backlink',
        );
      }
    }
  for (const lang of [0, 1]) {
    const pages = new Map();
    for (const slug of paths) {
      const html = await readFile(join(root, suffix(lang, slug), 'index.html'), 'utf8');
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((a) => a[1]);
      unique(ids, slug + ' rendered id');
      pages.set(slug, { html, ids: new Set(ids) });
    }
    for (const d of devices) {
      const target = base + '/' + suffix(lang, modelPath(d.key)) + '/';
      assert(pages.get('workshop').html.includes('href="' + target + '"'), 'workshop missing ' + target);
    }
    for (const s of studies) {
      const target = base + '/' + suffix(lang, labPath(s.experiment.key)) + '/';
      for (const slug of ['workshop', recordPath(s).split('/#')[0]])
        assert(pages.get(slug).html.includes('href="' + target + '"'), slug + ' missing ' + target);
    }
    for (const r of history) {
      const [path, hash] = r.path.split('#');
      const page = pages.get(path.replace(/\/$/, ''));
      assert(page && (!hash || page.ids.has(hash)), lang + ' unresolved ' + r.path);
    }
    const rendered = (slug, rx) => [...pages.get(slug).html.matchAll(rx)].map((m) => m[1]);
    assert.deepEqual(
      rendered('timeline', /data-key="([^"]+)"/g),
      timeline.map((m) => m.key),
    );
    assert.equal(rendered('timeline', /data-context="(no)"/g).length, counts[0]);
    for (const [slug, group, total] of [
      ['workshop', 'instruments', counts[2]],
      ['workshop', 'experiments', counts[3]],
    ]) {
      assert.equal(
        rendered(slug, /data-entry="([^"]+)"/g).filter((g) => g === group).length,
        total,
        slug + ' ' + group,
      );
    }
  }
  const media = await readdir(join(root, 'history'));
  for (const name of [
    'atrium.webp',
    'future.webp',
    'Gray907.png',
    'Gray932.png',
    ...recordings.map((r) => r.id + '.wav'),
  ])
    assert(media.includes(name), name);
  return {
    museumPages: paths.length * 2,
    exhibits: pieces.length,
    historicalRecords: timeline.length,
    countedEvents: countedEvents.length,
    instruments: devices.length,
    experiments: studies.length,
    simulations: labs.length,
    models: models.length,
    historyIndex: history.length,
    futureIndex: stories.length,
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  console.log(await verifyHistory(resolve(process.argv[2] || 'dist')));
