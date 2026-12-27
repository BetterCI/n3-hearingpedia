import type {ArticleInfo,GalleryImage,Source} from '../lib/figure-catalog';
import {normalize,queryMatcher} from '../lib/resource-search';
import {createFigureViewer} from './figure-viewer';

type Catalog={images:GalleryImage[];articles:Record<string,ArticleInfo>};
type Settings={
  total:number;endpoint:string;
  topics:{id:string;title:string;color:string}[];
  pageSize:number;root:string;articleRoot:string;
};
const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const {total,endpoint,topics,pageSize,root,articleRoot}:Settings=JSON.parse(get('gallery-data').textContent!);
const topicById=new Map(topics.map(t=>[t.id,t]));
const input=get<HTMLInputElement>('gallery-query');
const area=get<HTMLSelectElement>('gallery-topic');
const type=get<HTMLSelectElement>('gallery-kind');
const entry=get<HTMLSelectElement>('gallery-article');
const licensed=get<HTMLInputElement>('gallery-license');
const reset=get<HTMLButtonElement>('gallery-reset');
const grid=document.querySelector<HTMLElement>('.gallery .grid')!;
const template=grid.querySelector('article')!.cloneNode(true) as HTMLElement;
template.querySelector('img')!.removeAttribute('src');
const results=get('gallery-results');
const empty=document.querySelector<HTMLElement>('.gallery .empty')!;
const pager=document.querySelector<HTMLElement>('.gallery .pager')!;
const pages=get<HTMLSelectElement>('gallery-page');
const prev=get<HTMLButtonElement>('gallery-prev'),next=get<HTMLButtonElement>('gallery-next');
const dialog=get<HTMLDialogElement>('figure-view');
const canPreview=typeof dialog.showModal==='function';
const retry=get<HTMLButtonElement>('gallery-retry');
const status=results.querySelector('p')!;
let articles:Catalog['articles']={};
function prepare({images,articles:all}:Catalog){
  articles=all;
  return images.map(image=>({
    image,
    records:image.sources.map(source=>{
      const article=articles[source.article];
      const topic=topicById.get(article.area)!;
      let fields:string[]|undefined;
      return {article,source,keywords:()=>fields??=[article.title,article.english,...article.aliases,
        source.alt,source.caption,source.license,topic.title,image.kind,...source.credits.map(c=>c.label)].map(normalize)};
    })
  }));
}
let index:ReturnType<typeof prepare>|undefined;
let pending:Promise<Catalog>|undefined;
let version=0;
// The HTML contains a working selection of 12 figures. Load the searchable
// captions only on actual use, and apply only the latest input during a fetch.
async function useCatalog(action:()=>void){
  const ticket=++version;
  if(!index){
    retry.hidden=true;
    status.textContent='正在载入插图索引…';
    try{
      pending??=fetch(endpoint).then(response=>{
        if(!response.ok)throw new Error('Gallery index unavailable');
        return response.json();
      });
      const data=await pending;
      if(ticket!==version)return;
      index=prepare(data);
      pending=undefined;
      matches=index.map(({image})=>({image,first:image.sources[0]}));
      describe(matches.length);
    }catch{
      pending=undefined;
      if(ticket!==version)return;
      status.textContent='插图索引加载失败，请重试。';
      retry.hidden=false;
      retry.onclick=()=>useCatalog(action);
      return;
    }
  }
  action();
}
let matches:{image:GalleryImage;first:Source}[]=[];
let page=1;
const linkTo=(s:Source)=>articleRoot+s.article+'/#'+s.anchor;
const params=new URLSearchParams(location.search);
input.value=params.get('q')||'';
licensed.checked=params.get('cc')==='1';
for(const [field,key] of [[area,'area'],[entry,'article'],[type,'kind']] as const){
  field.value=params.get(key)||'';
  if(field.selectedIndex<0)field.selectedIndex=0;
}

function sync(imageId=''){
  const dest=new URL(location.href);
  const fields={q:input.value.trim(),area:area.value,article:entry.value,kind:type.value,
    cc:licensed.checked?'1':'',page:page>1?String(page):'',image:imageId};
  for(const [key,value] of Object.entries(fields)){
    if(value)dest.searchParams.set(key,value);else dest.searchParams.delete(key);
  }
  if(dest.href!==location.href)history.replaceState(null,'',dest);
}

function sourceInfo(source:Source){
  const section=document.createElement('section');
  const origin=document.createElement('a');
  origin.href=linkTo(source);
  origin.textContent='《'+articles[source.article].title+'》'+(source.interactive?'查看交互动画':'查看原文插图')+' ↗';
  const caption=document.createElement('p');
  const pieces=(source.caption||source.alt).split(/\$([^$]+)\$/);
  pieces.forEach((text,i)=>{
    if(i%2===0){caption.append(text);return}
    const formula=document.createElement('span');
    formula.textContent=text;
    caption.append(formula);
    void import('katex').then(({default:katex})=>{
      katex.render(text,formula,{throwOnError:false});
    }).catch(()=>{ /* The formula remains readable as plain text if offline. */ });
  });
  const credits=document.createElement('small');
  credits.textContent=source.license?'图注提及 '+source.license+'，适用对象见图注及原始来源。':'图注未列明 CC 许可，使用前请核对原始来源。';
  for(const item of source.credits){
    const a=document.createElement('a');
    a.href=item.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=item.label+' ↗';
    credits.append(a);
  }
  section.append(origin,caption,credits);
  return section;
}

function card(index:number){
  const {image,first}=matches[index];
  const article=articles[first.article];
  const topic=topicById.get(article.area)!;
  const card=template.cloneNode(true) as HTMLElement;
  const preview=card.querySelector<HTMLAnchorElement>('.preview')!;
  const img=preview.querySelector('img')!;
  img.alt=first.alt;
  img.src=preview.href=root+image.path;
  img.loading=index%pageSize<3?'eager':'lazy';
  preview.setAttribute('aria-label','放大查看 · '+first.alt);
  preview.dataset.index=String(index);
  if(canPreview)preview.setAttribute('aria-haspopup','dialog');
  const dot=card.querySelector<HTMLElement>('.topic')!;
  dot.textContent=topic.title;dot.style.setProperty('--tone',topic.color);
  card.querySelector('.kind')!.textContent=image.kind;
  card.querySelector('h2')!.textContent=first.alt;
  const origin=card.querySelector<HTMLAnchorElement>('.origin a')!;
  origin.textContent=article.title+(first.interactive?' · 查看交互动画':'')+' ↗';origin.href=linkTo(first);
  const count=card.querySelector<HTMLElement>('.origin span')!;
  count.hidden=image.sources.length<2;
  count.textContent=image.sources.length+' 处来源';
  return card;
}

function render(){
  const size=matches.length;
  const start=(page-1)*pageSize;
  const end=Math.min(size,start+pageSize);
  const items=[];
  for(let i=start;i<end;i++)items.push(card(i));
  grid.replaceChildren(...items);
  grid.hidden=!size;
  empty.hidden=!!size;
  const q=input.value.trim();
  empty.querySelector('a')!.search=q?'?q='+encodeURIComponent(q):'';
  describe(size);
}
function describe(size:number){
  const start=(page-1)*pageSize;
  const end=Math.min(size,start+pageSize);
  const max=Math.ceil(size/pageSize);
  status.textContent=size?'共 '+size+' 张 · 显示 '+(start+1)+'–'+end:'没有找到匹配的插图';
  reset.disabled=!(input.value||entry.value||type.value||area.value||licensed.checked||page>1);
  pager.hidden=max<2;
  if(pages.length!==max)pages.replaceChildren(...Array.from({length:max},(_,i)=>new Option('第 '+(i+1)+' / '+max+' 页',String(i+1))));
  pages.value=String(page);prev.disabled=page===1;next.disabled=page===max;
}
function filter(requested=1){
  const query=input.value.trim();
  const search=queryMatcher(query);
  matches=[];
  for(const {image,records} of index!){
    if(type.value&&image.kind!==type.value)continue;
    // Apply filters to a single occurrence, so a shared figure opens on the matching article.
    const found=records.find(({article,source,keywords})=>
      (!area.value||article.area===area.value)&&(!entry.value||article.slug===entry.value)
      &&(!licensed.checked||source.license)&&(!query||search.matches(keywords())));
    if(found)matches.push({image,first:found.source});
  }
  page=Math.max(1,Math.min(Math.ceil(matches.length/pageSize),Number.isSafeInteger(requested)?requested:1));
  render();
  sync();
}
let last=-1;
const open=createFigureViewer(()=>matches.length,i=>{
  const {image,first}=matches[i];
  const description=document.createDocumentFragment();
  const sources=[first,...image.sources.filter(s=>s!==first)];
  description.append(...sources.map(sourceInfo));
  return {src:root+image.path,alt:first.alt,description};
},i=>{
  last=i;
  page=Math.floor(i/pageSize)+1;
  sync(matches[i].image.id);
});
dialog.addEventListener('close',()=>{
  sync();
  if(last<0)return;
  if(Number(pages.value)!==page)render();
  const active=grid.querySelectorAll<HTMLAnchorElement>('.preview')[last%pageSize];
  if(active){
    active.focus({preventScroll:true});
    const box=active.getBoundingClientRect();
    if(box.top<80||box.bottom>innerHeight)active.scrollIntoView({block:'center'});
  }
});
function turnPage(n:number){
  page=Math.min(Math.max(1,n),Math.ceil(matches.length/pageSize));
  render();sync();
  results.scrollIntoView({block:'start'});
  grid.querySelector<HTMLElement>('.preview')?.focus({preventScroll:true});
}
function clear(){
  input.value=entry.value=area.value=type.value='';
  licensed.checked=false;
  apply();input.focus();
}
if(canPreview){
  for(const link of grid.querySelectorAll('.preview'))link.setAttribute('aria-haspopup','dialog');
  grid.addEventListener('click',event=>{
    const link=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('.preview'):null;
    if(!link||event.button||event.metaKey||event.altKey||event.ctrlKey||event.shiftKey)return;
    event.preventDefault();
    void useCatalog(()=>open(Number(link.dataset.index)));
  });
}
prev.onclick=()=>useCatalog(()=>turnPage(page-1));
next.onclick=()=>useCatalog(()=>turnPage(page+1));
pages.onchange=()=>{
  const requested=Number(pages.value);
  void useCatalog(()=>turnPage(requested));
};
reset.onclick=empty.querySelector('button')!.onclick=clear;
function apply(){
  grid.hidden=true;
  pager.hidden=empty.hidden=true;
  void useCatalog(()=>filter());
}
input.addEventListener('input',e=>{if(!(e as InputEvent).isComposing)apply()});
input.addEventListener('compositionend',apply);
for(const field of [area,type,entry,licensed])field.onchange=apply;
document.querySelector<HTMLElement>('.gallery .filters')!.hidden=false;
if(input.value||area.value||type.value||entry.value||licensed.checked||params.has('page')||params.has('image')){
  grid.hidden=true;
  void useCatalog(()=>{
    filter(Number(params.get('page')));
    const initial=matches.findIndex(m=>m.image.id===params.get('image'));
    if(initial>=0&&canPreview)open(initial);
  });
}else describe(total);
