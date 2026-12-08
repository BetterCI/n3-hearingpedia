import { readFile, writeFile, mkdir, readdir, copyFile, access } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { references } from '../src/data/references.ts';
import { knowledgeRelations } from '../src/data/relations.ts';

const slug = 'power-spectral-estimation';
const date = '2026-12-08';
const source = (await readFile('src/content/concepts/'+slug+'.md','utf8')).replaceAll('\r\n','\n');
const body = source.split('\n---\n').slice(1).join('\n---\n');
const refs = JSON.parse(source.match(/^references: (.+)$/m)[1]);
const links = [...new Set([...body.matchAll(/\]\(\.\.\/([^/]+)\//g)].map(m=>m[1]))];
const figures = [...body.matchAll(/<img src="([^"]+)"/g)].map(m=>m[1]);
for (const m of body.matchAll(/\[(\d+)\]\(#ref-([^\s)]+)\)/g))
  assert.equal(refs[Number(m[1])-1],m[2],'Citation order');
for (const m of body.matchAll(/href="#ref-([^"]+)">(\d+)/g))
  assert.equal(refs[Number(m[2])-1],m[1],'Figure citation order');
for (const id of refs) {
  assert(references[id], 'Missing reference '+id);
  assert(body.includes('#ref-'+id), 'Uncited reference '+id);
}
for (const target of links) await access('src/content/concepts/'+target+'.md');
for (const m of body.matchAll(/(?:src="|href="|\]\()(\/n3-hearingpedia\/(?:figures|code)\/[^")]+)/g))
  await access('public'+m[1].replace('/n3-hearingpedia',''));
assert.equal(figures.length,3);
const stats = {slug, knowledge_area:'methods',kind:'analysis',
  chinese_characters:(body.match(/[\u3400-\u9fff]/g)||[]).length,
  body_characters:body.length,sections:(body.match(/^## /gm)||[]).length,
  subsections:(body.match(/^### /gm)||[]).length,reference_ids:refs,wiki_links:links,
  status:'draft',depth:'in-depth'};
assert(stats.chinese_characters>=6000);
const assetDir = 'docs/drafts/assets/'+slug;
await mkdir(assetDir+'/fonts',{recursive:true});
for (const font of await readdir('node_modules/katex/dist/fonts'))
  if(font.endsWith('.woff2')) await copyFile('node_modules/katex/dist/fonts/'+font,assetDir+'/fonts/'+font);
const esc = s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const bibliography = refs.map((id,i)=>{
  const r=references[id];
  return '<p id="ref-'+id+'">['+(i+1)+'] '+esc(r.authors)+' ('+esc(r.year)+'). <a href="'+esc(r.url)+'">'+esc(r.title)+'</a>. '+esc(r.publication)+'。访问范围：'+r.access+'。'+esc(r.supports)+'</p>';
}).join('\n');
let previewBody = body.replaceAll('/n3-hearingpedia/figures/','../../public/figures/')
  .replaceAll('/n3-hearingpedia/code/','../../public/code/')
  .replace(/\]\(\.\.\/([^/]+)\/\)/g,'](https://betterci.github.io/n3-hearingpedia/concepts/$1/)');
const processor=await createMarkdownProcessor({remarkPlugins:[remarkMath],rehypePlugins:[[rehypeKatex,{throwOnError:true}]]});
const rendered=(await processor.render('# 功率谱估计\n\n> 深度词条 · 2026-12-08 · Draft，待专业审阅\n\n'+previewBody+'\n\n## 参考文献与访问范围\n\n'+bibliography)).code;
assert(!rendered.includes('katex-error'));
const katex=(await readFile('node_modules/katex/dist/katex.min.css','utf8')).replaceAll('url(fonts/','url(assets/'+slug+'/fonts/');
const css='*{box-sizing:border-box}body{margin:0;background:#f4f7fa;color:#263440;font:17px/1.9 "Microsoft YaHei",system-ui,sans-serif}main{max-width:1040px;margin:24px auto;padding:40px 56px;background:white}h1{font-size:36px}h2{margin-top:2em;border-bottom:1px solid #dce3eb;padding-bottom:.4em}h3{margin-top:1.6em}a{color:#216b9a}figure{margin:28px 0}img{width:100%;height:auto}figcaption{font-size:14px;color:#52616e}table{border-collapse:collapse;width:100%;font-size:15px}th,td{padding:10px;border:1px solid #dce3eb;text-align:left;vertical-align:top}.table-wrap,.katex-display{overflow-x:auto;overflow-y:hidden}.katex-display{padding:10px 0}blockquote{border-left:3px solid #92a6bd;margin-left:0;padding-left:16px;color:#52616e}p[id^="ref-"]{font-size:14px;overflow-wrap:anywhere}a[href^="#ref-"]{font-size:.72em;vertical-align:super;padding:0 2px}a[href^="#ref-"]::before{content:"["}a[href^="#ref-"]::after{content:"]"}@media(max-width:700px){main{margin:0;padding:20px 18px}body{font-size:16px}h1{font-size:30px}table{min-width:640px}figure img{min-width:680px}figure a{display:block;overflow-x:auto}}';
const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>功率谱估计 · 深度词条预览</title><style>'+katex+'\n'+css+'</style></head><body><main>'+rendered.replaceAll('<table>','<div class="table-wrap"><table>').replaceAll('</table>','</table></div>')+'</main></body></html>';
const preview='docs/drafts/'+slug+'-preview.html';
await writeFile(preview,html,'utf8');
const manifestPath='docs/research/wiki-evidence-map.json';
const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
const index=manifest.entries.findIndex(e=>e.slug===slug);
if(index<0)manifest.entries.push(stats);else manifest.entries[index]=stats;
manifest.date=date;
manifest.relations=knowledgeRelations.length;
await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n','utf8');
const report={...stats,figures,preview,relationships:knowledgeRelations.filter(r=>r.source===slug||r.target===slug).length,
  equations:(rendered.match(/class="katex-display"/g)||[]).length,
  validation_scope:'Entry citations, registered sources, local cross-links, assets and KaTeX rendering; whole-site checks recorded separately.'};
await mkdir('docs/research/'+slug+'-'+date,{recursive:true});
await writeFile('docs/research/'+slug+'-'+date+'/verification.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
