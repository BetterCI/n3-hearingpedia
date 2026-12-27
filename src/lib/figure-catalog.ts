import type { CollectionEntry } from 'astro:content';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { figureAnchor } from './figure-anchors.mjs';

export type FigureKind='科学图解'|'实物照片'|'情景插画';
export type ArticleInfo={
  title:string; english:string; slug:string; area:string; aliases:string[];
};
export type Source={
  article:string; anchor:string; alt:string; caption:string; license:string; interactive?:boolean;
  credits:{label:string;href:string}[];
};
export type GalleryImage={
  id:string; path:string; kind:FigureKind; sources:Source[];
};

function attribute(tag:string,key:string) {
  return tag.match(new RegExp('\\s'+key+'=(["\\x27])(.*?)\\1','is'))?.[2]||'';
}
// Legacy captions contain pre-rendered KaTeX. Its MathML, annotation and visual
// spans describe the same formula, so recover just the TeX before extracting text.
function mathSource(markup:string){
  const start=/<span class="katex">/g;
  let cursor=0, result='';
  for(let m=start.exec(markup);m;m=start.exec(markup)){
    const tags=/<\/?span\b[^>]*>/gi;
    tags.lastIndex=start.lastIndex;
    let depth=1;
    for(let tag=tags.exec(markup);tag;tag=tags.exec(markup)){
      depth+=tag[0].startsWith('</')?-1:1;
      if(depth)continue;
      const tex=markup.slice(m.index,tags.lastIndex).match(/<annotation encoding="application\/x-tex">(.+?)<\/annotation>/s)?.[1];
      if(tex){
        result+=markup.slice(cursor,m.index)+'$'+tex+'$';
        cursor=start.lastIndex=tags.lastIndex;
      }
      break;
    }
  }
  return result+markup.slice(cursor);
}
function plain(text:string){
  const decoded:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
  return mathSource(text)
    .replace(/<a\b[^>]*href=["']#ref-[^"']+["'][^>]*>\s*(\d+)\s*<\/a>/gi,'[$1]')
    .replace(/\[(.*?)\]\((?:https?:\/\/|#ref-)[^)]*\)/g,(s,label)=>s.includes('](#ref-')?'['+label+']':label)
    .replace(/<[^>]*>/g,'').replaceAll('**','')
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g,(_,entity)=>decoded[entity])
    .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)))
    .replace(/\s+/g,' ').trim();
}

function creditLinks(markup:string){
  const links=new Map<string,string>();
  const candidates=[
    ...Array.from(markup.matchAll(/<a\b[^>]*href="(https?:\/\/[^"]+)"[^>]*>(.*?)<\/a>/gis),m=>[m[1],m[2]]),
    ...Array.from(markup.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g),m=>[m[2],m[1]])
  ];
  for(const [url,label] of candidates)links.set(url.replaceAll('&amp;','&'),plain(label));
  return Array.from(links,([href,label])=>({href,label:label||'原始来源'}));
}

function category(path:string,markup:string):FigureKind|undefined{
  if(markup.includes('book-cover-figure'))return;
  if(path.endsWith('.svg'))return '科学图解';
  if(path.endsWith('/resonator.jpg'))return '实物照片';
  if(markup.includes('person-photo-figure')||path.startsWith('people/'))return;
  if(markup.includes('scenario-illustration'))return '情景插画';
  if(/\/photo-|sonagraph\.jpg$/.test(path))return '实物照片';
  return '科学图解';
}

// Each source keeps its own wording and credits. An attributed data set or
// audio recording in a caption need not confer the same license on the figure.
export function captionLicense(text:string){
  const mentions=text.match(/\bCC(?:0| BY(?:-[A-Z]+)*)(?: \d\.\d)?/gi);
  return [...new Set(mentions)].join('、');
}

export function extractFigures(body:string,article:string){
  const rows:{path:string;kind:FigureKind;source:Source}[]=[];
  for(const fig of body.matchAll(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi)){
    const markup=fig[0];
    const images=Array.from(markup.matchAll(/<img\b[^>]*>/gi));
    // Some older articles follow a standalone figure with a Markdown caption.
    const after=body.slice(fig.index!+markup.length).trimStart();
    const raw=markup.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i)?.[1]
      ?? (/^(?:\*\*)?图\s*\d/.test(after)?after.split(/\r?\n\s*\r?\n/,1)[0]:'');
    for(const [i,img] of images.entries()){
      const path=attribute(img[0],'src').replace(/^\/(?:n3-hearingpedia\/)?/,'');
      const alt=plain(attribute(img[0],'alt'));
      if(!/^(figures|people|books)\/[\w./-]+$/.test(path)||path.includes('..')||!alt)
        throw new Error('Unexpected article image: '+article+' '+path);
      const kind=category(path,markup);
      if(!kind)continue;
      // Device photo grids credit each image separately before their joint caption.
      const block=images.length>1?markup.slice(img.index!+img[0].length,images[i+1]?.index).split('</div>')[0]:'';
      const credit=Array.from(block.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)).at(-1)?.[1]||'';
      const caption=[plain(raw),plain(credit)].filter(Boolean).join(' ');
      // The live wave model hides its fallback image after hydration. Target
      // the surrounding figure so the controls stay visible in either mode.
      const model=markup.includes('data-wave-fallback') && attribute(markup.split('>')[0],'id');
      const source:Source={article,anchor:model||figureAnchor(path),
        ...(model?{interactive:true}:{}),alt:model?alt.split('；启用JavaScript')[0]+'（静态预览）':alt,
        caption,license:captionLicense(caption),
        credits:creditLinks(raw+'\n'+credit)};
      rows.push({path,kind,source});
    }
  }
  return rows;
}

const featured=[
  '01-openstax-cochlea.webp','02-window-tradeoff.svg','07-pitch-helix.svg',
  'mandarin-four-tones.svg','03-electrodograms.svg','itd-geometry.svg',
  '01-envelope-tfs-decomposition.svg','abr-waveform.svg','01-everyday-scenes.svg',
  'oae-transfer.svg','wave-and-envelope.svg','02-place-and-wave.svg'
];

export async function figureCatalog(entries:CollectionEntry<'concepts'>[]){
  const articles:Record<string,ArticleInfo>={};
  const images=new Map<string,GalleryImage>();
  const list=[...entries].sort((a,b)=>a.data.order-b.data.order);
  for(const {data,body} of list){
    const {slug,title,english,aliases,knowledge_area:area}=data;
    const rows=extractFigures(body||'',slug);
    if(!rows.length)continue;
    articles[slug]={slug,title,english,area,aliases};
    const ids=await Promise.all(rows.map(async row=>{
      const bytes=await readFile('public/'+row.path);
      return createHash('sha256').update(bytes).digest('hex').slice(0,24);
    }));
    rows.forEach(({path,kind,source},i)=>{
      const id=ids[i];
      const image=images.get(id);
      if(image)image.sources.push(source);
      else images.set(id,{id,path,kind,sources:[source]});
    });
  }
  function order(item:GalleryImage){
    const index=featured.indexOf(item.path.split('/').pop()!);
    return index<0?featured.length:index;
  }
  return {articles,images:Array.from(images.values()).sort((a,b)=>order(a)-order(b))};
}
