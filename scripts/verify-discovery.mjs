import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {prepare, rank} from '../src/lib/resource-search.ts';
import {comparisonFor} from '../src/lib/studio/listening-presets.ts';
import {filmAnchor,filmCatalog} from '../src/data/film-catalog.ts';

const base=(process.env.BASE_PATH||'/n3-hearingpedia').replace(/\/$/,'');
const get=async path=>readFile('dist/'+path+'index.html','utf8');
const search=await get('search/');
const rows=JSON.parse(search.match(/<script [^>]*id="resources"[^>]*>(.*?)<\/script>/s)[1]);
assert.equal(rows.length,new Set(rows.map(r=>r.href)).size,'Duplicate search targets');
const items=rows.map(prepare);
for(const row of rows){
  const {pathname,hash}=new URL(row.href,'https://example.org');
  assert.ok(pathname.startsWith(base+'/'),row.href);
  const html=await get(pathname.slice(base.length+1));
  if(hash)assert.ok(html.includes('id="'+decodeURIComponent(hash.slice(1))+'"'),row.href);
}
for(const query of ['OAE','声码器','ABR','缺失基频']){
  const result=rank(items,query);
  const first=new Set(result.slice(0,5).map(r=>r.type));
  for(const type of ['短片','实验','词条'])assert.ok(first.has(type),query+' missing '+type);
}
assert.equal(rank(items,'消失的基频')[0].type,'短片');
assert.equal(rank(items,'线性代数')[0].type,'课程');
const directory=await get('films/');
for (const page of ['explore/','explore/in-depth/']) {
  const html=await get(page);
  assert.ok(html.includes('id="with-films"')&&html.includes('id="with-labs"'));
  assert.equal((html.match(/data-directory-group\b/g)||[]).length>0,true);
  for(const group of html.matchAll(/<section [^>]*data-directory-group[^>]*id="([^"]+)"/g)) {
    assert.ok(html.includes('data-overview="'+group[1]+'"'),group[1]);
  }
}
const labs=rows.filter(r=>r.type==='实验');
const labDirectory=await get('lab/');
for(const item of labs)assert.ok(labDirectory.includes('href="'+item.href+'"'),item.href);
let activities=0;
for(const film of filmCatalog){
  const html=await get('concepts/'+film.concept+'/');
  const anchor=filmAnchor(film);
  assert.ok(directory.includes('/concepts/'+film.concept+'/#'+anchor+'"'),film.slug);
  assert.ok(html.includes('data-film-activity="'+film.slug+'"'),film.slug);
  assert.ok(html.includes('id="explanation"'),film.slug);
  const practice=html.match(new RegExp('href="'+base+'/lab/([a-z0-9-]+)/[?]film='+film.slug+'(?:#dp)?"'));
  if(practice){
    const lab=await get('lab/'+practice[1]+'/');
    const section=comparisonFor(practice[1])?.section ?? 'explanation';
    assert.ok(html.includes('id="'+section+'"') && html.includes('href="#'+section+'"'),film.slug+' explanation');
    assert.ok(lab.includes('data-lesson="'+film.slug+'"') && lab.includes('/concepts/'+film.concept+'/#'+section),film.slug);
    if(section!=='explanation')assert.ok(html.includes('/lab/'+practice[1]+'/?compare='),film.slug+' comparison');
    activities++;
  }
}
assert.ok(activities>=26);
console.log({resources:rows.length,labs:labs.length,films:filmCatalog.length,activities});
