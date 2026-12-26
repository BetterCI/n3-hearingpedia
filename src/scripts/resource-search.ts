import {prepare, rank, type Resource} from '../lib/resource-search';

const node=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const form=node<HTMLFormElement>('find-form');
const input=node<HTMLInputElement>('find-input');
const select=node<HTMLSelectElement>('find-domain');
const filters=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-kind]'));
const list=node('find-list'), message=node('find-count'), more=node('find-more');
const full=node('body-search'), textList=node('body-list'), textStatus=node('body-status');
const textMore=node('body-more');
const items=(JSON.parse(node('resources').textContent!) as Resource[]).map(prepare);
const params=new URLSearchParams(location.search);
input.value=params.get('q')||'';
select.value=params.get('domain')||'';
if(select.selectedIndex<0)select.selectedIndex=0;
let type=filters.find(f=>f.dataset.kind===params.get('type'))?.dataset.kind||'';
let limit=12, version=0, pending=0;
function card(href:string,type:string,title:string,summary:string){
  const a=document.createElement('a');
  a.href=href;
  const label=document.createElement('span'), info=document.createElement('div');
  const heading=document.createElement('strong'), sub=document.createElement('p');
  label.textContent=type;heading.textContent=title;sub.textContent=summary;
  info.append(heading,sub);a.append(label,info);
  return a;
}
type TextHit={data:()=>Promise<{url:string;meta:{title:string};excerpt:string;sub_results?:{url:string;title:string;excerpt:string}[]}>};
type Pagefind={search:(query:string, options:object)=>Promise<{results:TextHit[]}>};
let engine:Promise<Pagefind>|undefined;
let hits:TextHit[]=[],offset=0;
function plain(s:string){
  return s.replace(/<\/?mark>/g,'').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&amp;','&');
}
async function showHits(ticket:number) {
  textMore.hidden=true;
  try{
    const data=await Promise.all(hits.slice(offset,offset+6).map(hit=>hit.data()));
    if(ticket!==version)return;
    offset+=data.length;
    for(const item of data){
      const section=item.sub_results?.find(s=>s.url.includes('#'));
      textList.append(card(section?.url||item.url,'正文',item.meta.title+(section?' · '+section.title:''),plain(section?.excerpt||item.excerpt)));
    }
    textStatus.textContent=hits.length?'正文匹配 · '+hits.length+' 篇':'正文没有匹配，试试更短的词或英文缩写。';
    textMore.hidden=offset>=hits.length;
  }catch{if(ticket===version)textStatus.textContent='正文片段暂时无法加载，仍可使用上方目录。'}
}
async function searchBody(ticket:number, query:string) {
  try{
    const path=full.dataset.index!;
    engine??=import(/* @vite-ignore */ path) as Promise<Pagefind>;
    const api=await engine;
    if(ticket!==version)return;
    const domain=select.selectedOptions[0].textContent;
    const result=await api.search(query,select.value?{filters:{'领域':[domain]}}:{});
    if(ticket!==version)return;
    hits=result.results;offset=0;
    await showHits(ticket);
  }catch{
    engine=undefined;
    if(ticket===version)textStatus.textContent='全文索引未加载，仍可搜索名称和简介。';
  }
}
function render(restart=true) {
  const q=input.value.trim(),domain=select.value;
  const matches=rank(items,q,domain);
  const visible=matches.filter(r=>!type||r.type===type);
  const initial=!q&&!type&&!domain;
  for(const button of filters){
    const kind=button.dataset.kind!;
    const n=kind?matches.filter(r=>r.type===kind).length:matches.length;
    button.setAttribute('aria-pressed',String(kind===type));
    button.querySelector('span')!.textContent=String(n);
  }
  list.replaceChildren(...(initial?[]:visible.slice(0,limit).map(r=>card(r.href,r.type,r.title,r.summary))));
  more.hidden=initial||visible.length<=limit;
  message.textContent=initial?'输入关键词，或选择上方分类浏览。':visible.length?'目录匹配 · '+visible.length+' 项':'该分类没有匹配项，请换个关键词或选择全部分类。';
  const updated=new URLSearchParams();
  if(q)updated.set('q',q);
  if(type)updated.set('type',type);
  if(domain)updated.set('domain',domain);
  const target=location.pathname+(updated.size?'?'+updated:'');
  if(target!==location.pathname+location.search)history.replaceState(null,'',target);
  if(!restart)return;
  window.clearTimeout(pending);
  const ticket=++version;
  textList.replaceChildren();textMore.hidden=true;
  full.hidden=!q||!!type;
  if(!full.hidden){
    textStatus.textContent='正在检索词条正文…';
    pending=window.setTimeout(()=>searchBody(ticket,q),220);
  }
}
form.onsubmit=e=>{e.preventDefault();limit=12;render()};
let composing=false;
input.addEventListener('compositionstart',()=>{composing=true});
input.addEventListener('compositionend',()=>{composing=false;limit=12;render()});
input.oninput=()=>{if(!composing){limit=12;render()}};
select.onchange=()=>{limit=12;render()};
filters.forEach(b=>b.onclick=()=>{type=b.dataset.kind!;limit=12;render()});
more.onclick=()=>{limit+=12;render(false)};
textMore.onclick=()=>showHits(version);
render();
