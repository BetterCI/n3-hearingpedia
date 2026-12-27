import type { CollectionEntry } from 'astro:content';

type Entry=CollectionEntry<'concepts'>;

export function isTerm({data}:Entry) {
  return data.kind!=='person' && data.kind!=='course';
}

// Read only explicit editorial links. Never infer a target from a word in prose.
export function linkedTerms(body:string) {
  return new Set(Array.from(body.matchAll(/\.\.\/([a-z0-9-]+)\//g),m=>m[1]));
}

export function firstDefinition(body:string, fallback:string) {
  const intro=body.trim().split(/\n\s*\n/,1)[0];
  const end=intro.indexOf('。');
  if(end<0)return fallback;
  const sentence=intro.slice(0,end+1)
    .replace(/\[\d+\]\(#ref-[^)]+\)/g,'')
    .replace(/\[([^\]]+)\]\([^)]+\)/g,'$1')
    .replaceAll('**','')
    .replaceAll('$f_0$','f₀')
    .replace(/\$([a-z])\$/gi,'$1');
  return /[<>\[\]$\\]/.test(sentence)||sentence.length>220 ? fallback : sentence;
}

export function illustration(entry:Entry,filename?:string) {
  const images=[];
  if(entry.data.illustration)images.push(entry.data.illustration);
  for(const match of (entry.body||'').matchAll(/<img\b[^>]*>/g)){
    const src=match[0].match(/\bsrc="(?:\/n3-hearingpedia)?\/(figures\/[^"]+)"/)?.[1];
    const alt=match[0].match(/\balt="([^"]+)"/)?.[1];
    if(src&&alt)images.push({src,alt});
  }
  if(filename)return images.find(image=>image.src.endsWith('/'+filename));
  return images.find(image=>image.src.endsWith('.svg'))??images[0];
}

export function termInfo(entry:Entry){
  const {slug,title,english,summary,status}=entry.data;
  const image=illustration(entry);
  return {slug,title,english,status,definition:firstDefinition(entry.body||'',summary),
    image:image&&{src:image.src,alt:image.alt}};
}
