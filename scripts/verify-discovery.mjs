import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {prepare, rank} from '../src/lib/resource-search.ts';
import {comparisons} from '../src/data/comparisons.ts';
import {profiles} from '../src/museum/profiles.ts';
import {works} from '../src/museum/invisible-data.ts';
import {collection} from '../src/museum/catalog.ts';
import {topics,topicGroups} from '../src/data/topics.ts';
import {cardCover,coverWidths} from '../src/lib/film-covers.ts';
import {homeDemos, speechFile} from '../src/lib/home-demos.ts';
import {comparisonFor} from '../src/lib/studio/listening-presets.ts';
import {filmAnchor,filmCatalog,filmSeconds} from '../src/data/film-catalog.ts';

const base=(process.env.BASE_PATH||'/n3-hearingpedia').replace(/\/$/,'');
const get=async path=>readFile('dist/'+path+'index.html','utf8');
const navPaths=['explore','films','lab','worlds','museum','learn','models','map','glossary','compare','gallery','topics','people','about'];
const navFor=html=>html.match(/<nav\b[^>]*id="primary-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1]||'';
function checkNavigation(html,destination,mode='page'){
  const links=[...navFor(html).matchAll(/<a\b[^>]*>/g)].map(m=>m[0]);
  assert.ok(links.some(tag=>tag.includes('href="'+base+'/history/"')));
  assert.equal(links.length,navPaths.length+1,'Unexpected navigation length on '+destination);
  const selected=links.filter(tag=>tag.includes('aria-current='));
  assert.equal(selected.length,destination?1:0,'Active navigation for '+destination);
  if(destination){
    assert.ok(selected[0].includes('href="'+base+'/'+destination+'/"'),destination);
    assert.ok(selected[0].includes('aria-current="'+mode+'"'),destination+' current mode');
  }
}
for(const path of navPaths)checkNavigation(await get(path+'/'),path);
const search=await get('search/');
const rows=JSON.parse(search.match(/<script [^>]*id="resources"[^>]*>(.*?)<\/script>/s)[1]);
assert.equal(rows.length,new Set(rows.map(r=>r.href)).size,'Duplicate search targets');
const exhibits=rows.filter(row=>row.type==='展品');
assert.equal(exhibits.length,collection.length+4+works.length);
assert.ok(exhibits.some(row=>row.href===base+'/history/'&&row.summary.includes('AI 整理')));
assert.ok(exhibits.some(row=>row.href===base+'/museum/speech/'&&row.terms.includes('Atomic speech')));
const museum=await get('museum/');
assert.ok(museum.includes('id="hear"')&&museum.includes('id="another"'));
const speech=await get('museum/speech/');
for(const html of [museum,speech]){
  for(const kind of ['sine','atomic','mosaic','vocoder','interrupted','reversed','original']){
    assert.ok(html.includes('data-speech="'+kind+'"'),kind+' direct speech playback');
    if(kind!=='original')assert.ok(html.includes(base+'/museum/speech-'+kind+'.webp'),kind+' speech print');
  }
}
assert.ok(museum.includes('href="#speech"')&&museum.includes(base+'/museum/speech/'));
checkNavigation(speech,'museum','location');
for(const [section,method] of [['concepts/atomic-speech-model','atomic'],['concepts/speech-redundancy','mosaic'],['lab/programmable-vocoder','vocoder'],['lab/local-reversal','reversed']]){
  assert.ok(speech.includes(base+'/'+section+'/'));
  assert.ok((await get(section+'/')).includes(base+'/museum/speech/?method='+method),section);
}
const invisible=await get('museum/invisible/');
for(const w of works){
  const path='museum/invisible/'+w.key+'/';
  const detail=await get(path);
  assert.ok(exhibits.some(row=>row.href===base+'/'+path));
  for(const html of [invisible,museum,detail,...(w.wing===0?[speech]:[])])
    assert.ok(html.includes('data-work="'+w.key+'"')&&html.includes(base+'/museum/invisible/'+w.key+'.webp'),path);
  assert.ok(detail.includes('https://doi.org/'+w.doi)&&detail.includes(base+'/concepts/'+w.concept+'/'));
  assert.ok((await get('concepts/'+w.concept+'/')).includes(base+'/'+path));
}
const study=await get('museum/study/');
assert.ok(museum.includes(base+'/museum/study/')&&study.includes('id="handoff"')&&study.includes('id="csv"'));
for(const f of ['records.xlsx','protocol.html']){
  assert.ok(study.includes(base+'/museum/listening/'+f));
  assert.ok((await readFile('dist/museum/listening/'+f)).length>1000);
}
const atlas=await get('map/');
for(const e of collection){
  const href=base+'/museum/'+e.id+'/';
  assert.ok(exhibits.some(row=>row.href===href)&&museum.includes('href="'+href+'"'),href);
  assert.ok(museum.includes('data-hear="'+e.id+'"'),href+' missing direct playback');
  const html=await get('museum/'+e.id+'/');
  assert.ok(html.includes('id="reveal"')&&html.includes('id="notes"'),href+' missing optional notes');
  assert.ok(html.includes('id="discovery" hidden')&&html.includes('id="play"'),href);
  for(const name of e.name)assert.ok(html.includes(name),href+' missing '+name);
  assert.ok((await get('concepts/'+e.concept+'/')).includes('href="'+href+'"'),e.concept+' missing '+href);
  const profile=profiles[e.id].slug;
  assert.ok(html.includes('href="'+base+'/concepts/'+profile+'/"')&&
    (await get('concepts/'+profile+'/')).includes('href="'+href+'"'),profile+' ↔ '+e.id);
  for(const slug of [e.concept,profile]){
    const group=atlas.split('data-exhibits="'+slug+'"')[1]?.split('</nav>')[0];
    assert.ok(group?.includes('href="'+href+'"'),'map '+slug+' missing '+href);
  }
  assert.ok((await get('lab/'+e.lab+'/')).includes('href="'+href+'"'),e.lab+' missing '+href);
}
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
const topicPage=await get('topics/');
const topicRows=rows.filter(row=>row.type==='专题');
assert.equal(topicRows.length,topics.length);
assert.equal((topicPage.match(/class="topic-section"/g)||[]).length,topics.length);
assert.equal((topicPage.match(/class="topic-card"/g)||[]).length,topics.length);
for(const group of topicGroups)assert.ok(topicPage.includes('data-filter="'+group.id+'"'));
for(const topic of topics){
  const page=topicPage.split('<article class="topic-section" id="'+topic.id+'"')[1]?.split('</article>')[0];
  const resource=topicRows.find(row=>row.href===base+'/topics/#'+topic.id);
  const film=filmCatalog.find(f=>f.slug===topic.film);
  assert.equal(resource?.title,topic.title,topic.id);
  assert.ok(page?.includes(topic.question)&&page.includes(topic.task)&&page.includes(topic.reflect),topic.id);
  const filmPath=base+'/concepts/'+film.concept+'/#'+filmAnchor(film);
  assert.ok(page.includes('href="'+filmPath+'"')&&page.includes(cardCover(film.slug,480)),topic.id+' film');
  assert.deepEqual(resource.links.map(link=>link.href),[filmPath,base+'/lab/'+topic.labs[0]+'/']);
  const reading=page.match(/<ol[^>]*>(.*?)<\/ol>/s)?.[1];
  assert.ok(reading,topic.id+' reading order');
  assert.deepEqual([...reading.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),
    topic.steps.map(([slug])=>base+'/concepts/'+slug+'/'),topic.id);
  for(const [,focus] of topic.steps)assert.ok(reading.includes(focus),topic.id+' missing reading prompt');
  for(const lab of topic.labs)assert.ok(page.includes('href="'+base+'/lab/'+lab+'/"'),topic.id+' missing '+lab);
  if(topic.comparison)assert.ok(page.includes('href="'+base+'/compare/#'+topic.comparison+'"'),topic.id);
}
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
const glossary=await get('glossary/');
const previewData=html=>JSON.parse(html.match(/<script [^>]*id="term-data"[^>]*>(.*?)<\/script>/s)?.[1]??'[]');
const terms=new Map(previewData(glossary).map(term=>[term.href,term]));
const termRows=rows.filter(row=>row.type==='词条');
assert.equal(terms.size,termRows.length);
assert.equal((glossary.match(/<a\b[^>]*\bdata-term-link\b/g)||[]).length,termRows.length);
for(const [q,id] of [['ABR vs OAE','oae-abr'],['FFT STFT','fft-stft'],['响度和声强','intensity-loudness']]){
  assert.equal(rank(items,q).find(row=>row.type==='对比')?.href,base+'/compare/#'+id,q);
}
const compare=await get('compare/');
const pairs=rows.filter(row=>row.type==='对比');
assert.equal(pairs.length,comparisons.length);
for(const pair of comparisons){
  const hit=pairs.find(row=>row.href===base+'/compare/#'+pair.id);
  assert.equal(hit?.title,pair.title);
  assert.ok(glossary.includes('href="'+hit.href+'"'),pair.title);
  assert.ok(compare.includes('id="'+pair.id+'"'),pair.id);
  assert.ok(compare.includes('/'+pair.figure[1]+'"'),pair.figure[1]);
  for(const lab of pair.labs)assert.ok(compare.includes('href="'+base+'/lab/'+lab+'/"'),lab);
}
for(const row of termRows){
  const term=terms.get(row.href);
  assert.equal(term?.title,row.title);
  assert.ok(term.definition&&term.english&&!/[\[\]<>$\\]|\*\*/.test(term.definition),term.slug);
  if(term.image){
    assert.ok(term.image.alt&&term.image.src.startsWith(base+'/figures/'),term.slug);
    await readFile('dist/'+term.image.src.slice(base.length+1));
  }
  for(const pair of term.pairs)assert.ok(pairs.some(r=>r.href===pair.href),pair.href);
}
const gallery=await get('gallery/');
const settings=JSON.parse(gallery.match(/<script [^>]*id="gallery-data"[^>]*>(.*?)<\/script>/s)[1]);
assert.equal(settings.endpoint,base+'/gallery-index.json');
const {images,articles:galleryArticles}=JSON.parse(await readFile('dist/gallery-index.json','utf8'));
assert.equal(images.length,settings.total);
assert.ok(!settings.images,'Only the first page should be embedded in the HTML');
assert.equal((gallery.match(/class="preview"/g)||[]).length,settings.pageSize);
images.slice(0,settings.pageSize).forEach((image,i)=>{
  assert.ok(gallery.includes('data-index="'+i+'" href="'+base+'/'+image.path+'"'),image.path);
});
assert.ok(images.length>0);
assert.equal(new Set(images.map(image=>image.id)).size,images.length,'Duplicate gallery image IDs');
const byArticle=new Map();
for(const image of images){
  assert.ok(image.sources.length>0,image.path);
  await readFile('dist/'+image.path);
  for(const source of image.sources){
    assert.ok(galleryArticles[source.article] && source.alt && source.caption,image.path);
    for(const credit of source.credits)assert.match(credit.href,/^https?:\/\//);
    if(!byArticle.has(source.article))byArticle.set(source.article,new Map());
    const targets=byArticle.get(source.article);
    assert.ok(!targets.has(source.anchor),source.article+' duplicate gallery target '+source.anchor);
    targets.set(source.anchor,source.interactive?'figure':'img');
  }
}
let gallerySources=0;
let previews=0;
let articles=0,sections=0,citations=0,figures=0;
for(const row of rows){
  const {pathname,hash}=new URL(row.href,'https://example.org');
  assert.ok(pathname.startsWith(base+'/'),row.href);
  const html=await get(pathname.slice(base.length+1));
  if(hash)assert.ok(html.includes('id="'+decodeURIComponent(hash.slice(1))+'"'),row.href);
  if(['词条','人物','课程'].includes(row.type)){
    articles++;
    checkNavigation(html,({'词条':'explore','课程':'learn','人物':'people'})[row.type],'location');
    const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
    for(const id of ['reader-sections','source-view','figure-view','reference-tools','explanation','references','article-top']){
      assert.ok(ids.has(id),row.href+' missing '+id);
    }
    const contents=html.match(/<nav [^>]*id="reader-sections"[^>]*>(.*?)<\/nav>/s)?.[1];
    assert.ok(contents,row.href);
    const links=new Set([...contents.matchAll(/href="#([^"]+)"/g)].map(m=>decodeURIComponent(m[1])));
    for(const id of links)assert.ok(ids.has(id),row.href+' invalid section '+id);
    const body=html.split('class="prose wiki-prose"')[1].split('<section class="references"')[0];
    const slug=pathname.split('/').at(-2);
    const targetsForArticle=byArticle.get(slug);
    if(targetsForArticle){
      assert.ok(html.includes('href="'+base+'/gallery/?article='+slug+'"'),row.href+' missing gallery link');
      const anchors=[...body.matchAll(/<(img|figure)\b[^>]*\sid="([^"]+)"/g)];
      for(const [anchor,tag] of targetsForArticle){
        assert.equal(anchors.filter(m=>m[1]===tag && m[2]===anchor).length,1,row.href+'#'+anchor);
        gallerySources++;
      }
      byArticle.delete(slug);
    }
    const linked=new Map(previewData(html).map(t=>[t.href,t]));
    for(const [,href] of body.matchAll(/<a\b[^>]*\bhref="(\.\.\/[a-z0-9-]+\/)"/g)){
      const dest=new URL(href,'https://example.org'+row.href).pathname;
      if(!terms.has(dest))continue;
      assert.deepEqual(linked.get(dest),terms.get(dest),row.title+' missing preview for '+dest);
      previews++;
    }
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
assert.equal(byArticle.size,0,'Unmatched gallery articles '+[...byArticle.keys()].join(', '));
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
const filmOptions=JSON.parse(home.match(/<script [^>]*id="film-options"[^>]*>(.*?)<\/script>/s)[1]);
assert.equal(filmOptions.length,filmCatalog.length);
assert.ok(home.includes('id="more-films"')&&home.includes('aria-controls="film-picks"'));
for(const film of filmCatalog){
  const pick=filmOptions.find(entry=>entry.slug===film.slug);
  assert.equal(pick?.title,film.title,film.slug);
  assert.equal(pick.episode,film.episode);
  assert.equal(pick.seconds,filmSeconds(film.slug));
  assert.equal(pick.watch,base+'/concepts/'+film.concept+'/#'+filmAnchor(film));
  const tile=directory.split('data-episode="'+film.episode+'"')[1]?.split('</article>')[0];
  assert.ok(tile?.includes('href="'+pick.watch+'"')&&tile.includes('href="'+pick.practice+'"'),film.slug+' activity mismatch');
  for(const e of collection.filter(e=>e.film===film.slug)){
    const href=base+'/museum/'+e.id+'/';
    assert.ok(tile.includes('href="'+href+'"')&&(await get('concepts/'+film.concept+'/')).includes('href="'+href+'"'),film.slug+' missing '+href);
  }
  assert.ok(tile.includes(pick.lab?'实验 · '+pick.lab:'看观察题'),film.slug+' activity label');
}
// Check generated URLs rather than just the fallback JPG that older clients see.
const discovery=JSON.parse(await readFile('dist/discovery-figures.json','utf8'));
assert.ok(discovery.length&&home.includes('data-catalog="'+base+'/discovery-figures.json"'));
assert.ok(!home.includes('data-figure-catalog'));
for(const entry of discovery){
  assert.ok(entry.href.startsWith(base+'/concepts/')&&entry.figures.length,entry.href);
  assert.ok(rows.some(row=>row.href===entry.href),entry.href);
  for(const f of entry.figures){
    assert.ok(f.alt&&f.src.startsWith(base+'/figures/'),f.src);
    await readFile('dist/'+f.src.slice(base.length+1));
  }
}
let coverBytes=0, posterBytes=0;
for(const {slug} of filmCatalog){
  const poster=base+'/video/'+slug+'/cover.jpg';
  const bytes=(await readFile('dist/video/'+slug+'/cover.jpg')).length;
  posterBytes+=bytes;
  for(const width of coverWidths){
    const path=cardCover(slug,width);
    const file=await readFile('dist/'+path);
    assert.equal(file.toString('ascii',8,12),'WEBP',path);
    const candidate=base+'/'+path+' '+width+'w';
    assert.ok(directory.includes(candidate),candidate);
    if(home.includes(poster))assert.ok(home.includes(candidate),candidate);
    if(width===coverWidths[0])coverBytes+=file.length;
  }
}
assert.ok(coverBytes<posterBytes,'Card previews should be smaller than the full posters');
checkNavigation(home,'');
for(const target of navPaths)assert.ok(navFor(home).includes('href="'+base+'/'+target+'/"'),target);
for(const id of ['primary-nav','reference-menu']){
  assert.ok(home.includes('aria-controls="'+id+'"')&&home.includes('id="'+id+'"'),id);
}
const referenceRoutes=['glossary','compare','gallery'];
for(const [here,html] of [['',home],['explore',overview],['glossary',glossary],['compare',compare],['gallery',gallery]]){
  const bar=html.match(/<nav\b[^>]*aria-label="查阅工具"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(bar,'Missing reference links in '+here);
  for(const route of referenceRoutes){
    const target=route===here?'explore':route;
    assert.ok(bar.includes('href="'+base+'/'+target+'/"'),here+' missing '+target);
  }
}
assert.ok(home.includes('id="next-demo"') && home.includes('aria-controls="sound-example"'));
assert.equal(homeDemos.length,12);
assert.equal((home.match(/data-demo="/g)||[]).length,homeDemos.length);
for (const demo of homeDemos) {
  const panel=home.split('data-demo="'+demo.film+'"')[1]?.split('</footer>')[0];
  assert.ok(panel?.includes(demo.question)&&panel.includes(demo.insight),demo.topic);
  assert.equal(panel.match(/aria-pressed="false"/g)?.length,2,demo.topic);
  const film=filmOptions.find(item=>item.slug===demo.film);
  assert.ok(panel.includes('href="'+film.watch+'"'),demo.topic+' missing film');
  const path=film.practice.split('?')[0];
  assert.ok(panel.includes('href="'+path+(demo.compare?'?compare=A':'')+'"'),demo.topic+' experiment');
  if(demo.compare)assert.ok(labDirectory.includes('href="'+path+'?compare=B"'),demo.topic+' quick link');
  if(demo.film==='vocoder')for(const i of [0,1]){
    assert.ok(panel.includes('data-speech="'+base+'/'+speechFile(i)+'"'));
    await readFile('dist/'+speechFile(i));
  }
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
console.log({resources:rows.length,terms:terms.size,comparisons:pairs.length,previews,labs:labs.length,films:filmCatalog.length,activities,articles,sections,citations,figures,galleryImages:images.length,gallerySources,discoveryArticles:discovery.length,coverBytes,posterBytes});
