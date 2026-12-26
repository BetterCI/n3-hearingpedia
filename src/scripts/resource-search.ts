import {highlight} from './search-text';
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
const reset=node('find-reset'), jump=node('body-jump');
const areas=node('area-links'), broader=node<HTMLAnchorElement>('broaden-search');
const areaById=new Map(Array.from(areas.querySelectorAll<HTMLAnchorElement>('a[data-area]'),a=>[a.dataset.area,a]));
function card({href,type,title,summary,links,area,english}:Pick<Resource,'href'|'type'|'title'|'summary'|'links'|'area'|'english'>){
  const result=document.createElement('article');
  const a=document.createElement('a');
  a.href=href;
  a.className='hit';
  a.dataset.type=type;
  const label=document.createElement('span'), info=document.createElement('div');
  const heading=document.createElement('strong'), sub=document.createElement('p');
  label.textContent=type;
  highlight(heading,title,input.value);
  highlight(sub,summary,input.value);
  info.append(heading);
  if(english){
    const name=document.createElement('small');
    name.lang='en';
    highlight(name,english,input.value);
    info.append(name);
  }
  info.append(sub);a.append(label,info);
  result.append(a);
  const group=area&&areaById.get(area);
  const actions=[...(links||[])];
  if(group)actions.push({label:group.querySelector('span')!.textContent!,href:group.href});
  if(actions.length){
    const nav=document.createElement('nav');
    nav.setAttribute('aria-label',title+'相关内容');
    for(const link of actions){
      const go=document.createElement('a');
      go.href=link.href;go.textContent=link.label+' ↗';nav.append(go);
    }
    result.append(nav);
  }
  return result;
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
      textList.append(card({href:section?.url||item.url,type:'正文',title:item.meta.title+(section?' · '+section.title:''),summary:plain(section?.excerpt||item.excerpt)}));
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
    jump.textContent='正文 '+hits.length+' 篇 ↓';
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
  list.replaceChildren(...(initial?[]:visible.slice(0,limit).map(card)));
  more.hidden=initial||visible.length<=limit;
  areas.hidden=!initial;
  reset.hidden=initial;
  reset.textContent=q&&!type&&!domain?'清空搜索':'重置全部';
  broader.hidden=!!visible.length||!(type||domain);
  broader.href=location.pathname+(q?'?q='+encodeURIComponent(q):'');
  message.textContent=initial?'收录 '+items.length+' 项内容，可按类型或领域浏览。':visible.length?'目录匹配 · '+visible.length+' 项':
    type||domain?'当前筛选条件下没有结果。':'目录中没有匹配项。';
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
  full.hidden=jump.hidden=!q||!!type;
  jump.textContent='查正文 ↓';
  if(!full.hidden){
    textStatus.textContent='正在检索词条正文…';
    pending=window.setTimeout(()=>searchBody(ticket,q),220);
  }
}
reset.onclick=()=>{
  type='';select.value='';input.value='';limit=12;render();input.focus();
};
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
