import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {prepare, rank} from '../src/lib/resource-search.ts';
import {examples} from '../src/lib/daily-sounds.ts';
import {comparisonFor} from '../src/lib/studio/listening-presets.ts';
import {filmAnchor,filmCatalog,filmSeconds} from '../src/data/film-catalog.ts';

const base=(process.env.BASE_PATH||'/n3-hearingpedia').replace(/\/$/,'');
const get=async path=>readFile('dist/'+path+'index.html','utf8');
const search=await get('search/');
const rows=JSON.parse(search.match(/<script [^>]*id="resources"[^>]*>(.*?)<\/script>/s)[1]);
assert.equal(rows.length,new Set(rows.map(r=>r.href)).size,'Duplicate search targets');
const items=rows.map(prepare);
const suggestions=JSON.parse(await readFile('dist/search-index.json','utf8'));
assert.deepEqual(rows,suggestions,'Quick search and full search have different catalogs');
const overview=await get('explore/');
assert.ok(overview.includes('id="directory-query"')&&overview.includes('id="directory-domain"'));
for(const row of rows){
  assert.ok(search.includes('data-kind="'+row.type+'"'),row.type);
  if(row.area)assert.ok(overview.includes('data-overview="'+row.area+'"'),row.title);
  for(const link of row.links||[]){
    const {pathname,hash}=new URL(link.href,'https://example.org');
    assert.ok(pathname.startsWith(base+'/'),link.href);
    const html=await get(pathname.slice(base.length+1));
    if(hash)assert.ok(html.includes('id="'+decodeURIComponent(hash.slice(1))+'"'),link.href);
  }
}
assert.equal(rows.filter(r=>r.type==='专题').length,(await get('topics/')).match(/class="topic-section"/g).length);
assert.equal(rank(items,'Ｏ．Ａ．Ｅ．')[0].title,'耳声发射');
assert.equal(rank(items,'OAE').find(r=>r.type==='实验')?.href,base+'/lab/virtual-oae/');
assert.equal(rank(items,'主动降噪').find(r=>r.type==='短片')?.title,'世界突然安静了');
assert.equal(rank(items,'音色感知')[0].links.filter(a=>a.href.includes('/lab/timbre/')).length,1);
for(const film of filmCatalog){
  const match=rank(items,'第 '+film.episode+' 期').find(r=>r.type==='短片');
  assert.equal(match?.title,film.title);
  const article=rows.find(r=>r.href===base+'/concepts/'+film.concept+'/');
  assert.ok(article.links.some(a=>a.href===match.href),film.slug+' missing direct link');
}
let articles=0,sections=0,citations=0,figures=0;
for(const row of rows){
  const {pathname,hash}=new URL(row.href,'https://example.org');
  assert.ok(pathname.startsWith(base+'/'),row.href);
  const html=await get(pathname.slice(base.length+1));
  if(hash)assert.ok(html.includes('id="'+decodeURIComponent(hash.slice(1))+'"'),row.href);
  if(['词条','人物','课程'].includes(row.type)){
    articles++;
    const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
    for(const id of ['reader-sections','source-view','figure-view','reference-tools','explanation','references','article-top']){
      assert.ok(ids.has(id),row.href+' missing '+id);
    }
    const contents=html.match(/<nav [^>]*id="reader-sections"[^>]*>(.*?)<\/nav>/s)?.[1];
    assert.ok(contents,row.href);
    const links=new Set([...contents.matchAll(/href="#([^"]+)"/g)].map(m=>decodeURIComponent(m[1])));
    for(const id of links)assert.ok(ids.has(id),row.href+' invalid section '+id);
    const body=html.split('class="prose wiki-prose"')[1].split('<section class="references"')[0];
    for(const [,id] of body.matchAll(/<h[23]\b[^>]*\bid="([^"]+)"/g)){
      assert.ok(links.has(id),row.href+' section not in contents '+id);
      sections++;
    }
    const refs=[...html.matchAll(/<li [^>]*data-number="(\d+)"[^>]*id="(ref-[^"]+)"/g)];
    assert.ok(refs.length>0 && refs.every((m,i)=>Number(m[1])===i+1),row.href+' citation numbers');
    const targets=new Set(refs.map(m=>m[2]));
    for(const [,id] of body.matchAll(/href="#(ref-[^"]+)"/g)){
      assert.ok(targets.has(id),row.href+' unknown reference '+id);
      citations++;
    }
    figures+=[...body.matchAll(/<img\b[^>]*\bsrc="/g)].length;
  }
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
const home=await get('');
for (const [i, example] of examples.entries()) {
  const panel='sound-example-'+i;
  assert.ok(home.includes('aria-controls="'+panel+'"') && home.includes('id="'+panel+'"'),example.topic);
  const page=await get('concepts/'+example.film+'/');
  const route=page.match(new RegExp('href="('+base+'/lab/[a-z0-9-]+/)[?]film='+example.film+'"'))?.[1];
  assert.ok(route && home.includes('href="'+route+'?compare=A"'),example.topic+' preview');
  assert.ok(labDirectory.includes('href="'+route+'?compare=B"'),example.topic+' quick link');
}
for(const item of labs)assert.ok(labDirectory.includes('href="'+item.href+'"'),item.href);
assert.equal((directory.match(/data-episode="/g)||[]).length,filmCatalog.length);
assert.ok(labDirectory.includes('id="with-film"'));
let activities=0;
for(const film of filmCatalog){
  const html=await get('concepts/'+film.concept+'/');
  const anchor=filmAnchor(film);
  assert.ok(directory.includes('/concepts/'+film.concept+'/#'+anchor+'"'),film.slug);
  const seconds=filmSeconds(film.slug);
  const duration=Math.floor(seconds/60)+' 分'+(seconds%60?' '+seconds%60+' 秒':'钟');
  const player=html.split('data-film="'+film.slug+'"')[1]?.split('</section>')[0];
  assert.ok(player?.includes(duration),film.slug+' player runtime');
  const tile=directory.split('data-episode="'+film.episode+'"')[1]?.split('</article>')[0];
  assert.ok(tile?.includes('datetime="PT'+seconds+'S"'),film.slug+' cover runtime');
  assert.ok(html.includes('data-film-activity="'+film.slug+'"'),film.slug);
  assert.ok(html.includes('id="explanation"'),film.slug);
  const practice=html.match(new RegExp('href="'+base+'/lab/([a-z0-9-]+)/[?]film='+film.slug+'(?:#dp)?"'));
  if(practice){
    const lab=await get('lab/'+practice[1]+'/');
    const watch='/concepts/'+film.concept+'/#'+anchor+'"';
    assert.ok(lab.includes('class="related-films"') && lab.includes(watch),film.slug+' lab to film');
    if(!practice[1].startsWith('virtual-'))assert.ok(labDirectory.includes(watch),film.slug+' catalog to film');
    const section=comparisonFor(practice[1])?.section ?? 'explanation';
    assert.ok(html.includes('id="'+section+'"') && html.includes('href="#'+section+'"'),film.slug+' explanation');
    assert.ok(lab.includes('data-lesson="'+film.slug+'"') && lab.includes('/concepts/'+film.concept+'/#'+section),film.slug);
    if(section!=='explanation')assert.ok(html.includes('/lab/'+practice[1]+'/?compare='),film.slug+' comparison');
    activities++;
  }else{
    const id='observe-'+film.slug;
    assert.ok(html.includes('id="'+id+'"') && tile.includes('/concepts/'+film.concept+'/#'+id+'"'),film.slug+' observation link');
  }
}
assert.ok(activities>=26);
console.log({resources:rows.length,labs:labs.length,films:filmCatalog.length,activities,articles,sections,citations,figures});
