import assert from 'node:assert/strict';
import {test} from 'node:test';
import {extractFigures,captionLicense,figureCatalog} from '../src/lib/figure-catalog.ts';
import {remarkFigureAnchors} from '../src/lib/figure-anchors.mjs';

const picture=(name,alt='示意图')=>'<img src="/n3-hearingpedia/figures/'+name+'" alt="'+alt+'" loading="lazy" />';
const figure=(name,text)=>'<figure>'+picture(name)+'<figcaption>'+text+'</figcaption></figure>';

test('Standalone captions keep reference numbers, credits and inline formulae',()=>{
  const alt="听觉敏感度 d' 示意";
  const md='<figure>'+picture('a.svg',alt)+'</figure>\n\n**图 1｜标题。** $x$。[1](#ref-a) [署名](https://example.org/) CC BY-SA 4.0。\n\n正文';
  const [{source}]=extractFigures(md,'one');
  assert.equal(source.alt,alt);
  assert.equal(source.caption,'图 1｜标题。 $x$。[1] 署名 CC BY-SA 4.0。');
  assert.equal(source.license,'CC BY-SA 4.0');
  assert.deepEqual(source.credits,[{label:'署名',href:'https://example.org/'}]);
  assert.equal(captionLicense('原创教学示意图。'),'');
  assert.equal(captionLicense('原始数据 CC BY 4.0；图注 CC BY 4.0。'),'CC BY 4.0');
});

test('Pre-rendered equations appear once and keep surrounding words',()=>{
  const math='<span class="katex"><span><math><annotation encoding="application/x-tex">x_0</annotation></math></span><span><span>x</span>0</span></span>';
  const [{source}]=extractFigures(figure('b.svg','左图'+math+'，右图'+math+'。<a href="#ref-book">2</a>'),'one');
  assert.equal(source.caption,'左图$x_0$，右图$x_0$。[2]');
});

test('Animated models link to the controls, not the hidden fallback',()=>{
  const html='<figure id="model"><a data-wave-fallback>'+picture('wave.svg','模型；启用JavaScript可调频率')+'</a><figcaption>调频动画</figcaption></figure>';
  const [{source}]=extractFigures(html,'wave');
  assert.equal(source.anchor,'model');
  assert.equal(source.interactive,true);
  assert.equal(source.alt,'模型（静态预览）');
});

test('A device panel preserves the credit of each photo without merging licences',()=>{
  const block=(id,license)=>'<div>'+picture('photo-'+id+'.jpg')+'<p>'+id+'</p><p>摄影 '+id+' '+license+'</p></div>';
  const rows=extractFigures('<figure>'+block('a','CC BY 4.0')+block('b','CC BY-SA 3.0')+'<figcaption>两种传声器</figcaption></figure>','mic');
  assert.deepEqual(rows.map(r=>r.source.license),['CC BY 4.0','CC BY-SA 3.0']);
  assert.equal(rows[1].source.caption,'两种传声器 摄影 b CC BY-SA 3.0');
});

test('Portrait and book images stay out, while scientific diagrams in biographies remain',()=>{
  const photo='<figure class="person-photo-figure">'+picture('person.jpg')+'</figure>';
  const book='<figure class="book-cover-figure">'+picture('book.png')+'</figure>';
  const chart='<figure class="person-photo-figure">'+picture('experiment.svg')+'</figure>';
  assert.equal(extractFigures(photo+book+chart,'person').length,1);
});

test('Article anchors do not replace surrounding legacy IDs or touch code examples',()=>{
  const html={type:'html',value:'<figure id="old">'+picture('a-1.svg')+'</figure>'};
  const code={type:'code',value:picture('example.svg')};
  const tree={children:[html,code]};
  remarkFigureAnchors()(tree);
  remarkFigureAnchors()(tree);
  assert.ok(html.value.includes('id="old"'));
  assert.equal(html.value.match(/id="illustration-a-1"/g).length,1);
  assert.equal(code.value,picture('example.svg'));
});

test('Duplicate files retain both source articles and their distinct jump targets',async()=>{
  const entry=(slug,path)=>({data:{slug,order:1},body:figure(path,slug)});
  const result=await figureCatalog([
    entry('cochlea','cochlea/01-openstax-cochlea.webp'),
    entry('auditory-nerve','auditory-nerve/nerve-anatomy.webp')
  ]);
  assert.equal(result.images.length,1);
  assert.deepEqual(result.images[0].sources.map(s=>s.anchor),['illustration-01-openstax-cochlea','illustration-nerve-anatomy']);
});
