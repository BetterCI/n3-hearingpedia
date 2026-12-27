import {normalize,queryMatcher} from '../lib/resource-search';

const controls=document.querySelector<HTMLElement>('#directory-controls')!;
const search=controls.querySelector<HTMLInputElement>('#directory-query')!;
const domain=controls.querySelector<HTMLSelectElement>('#directory-domain')!;
const layer=controls.querySelector<HTMLSelectElement>('#directory-area')!;
const labels=Array.from(layer.options,option=>option.textContent);
const films=controls.querySelector<HTMLInputElement>('#with-films')!;
const labs=controls.querySelector<HTMLInputElement>('#with-labs')!;
const total=document.getElementById('visible-total')!;
const reset=document.getElementById('clear-directory')!;
const expand=document.querySelector<HTMLAnchorElement>('#expand-directory')!;
const overview=Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-overview]'));
const depths=document.querySelectorAll<HTMLAnchorElement>('.depth-filter a');
const groups=Array.from(document.querySelectorAll<HTMLElement>('[data-directory-group]'),section=>{
  const cards=Array.from(section.querySelectorAll<HTMLElement>('.concept-card'),card=>{
    const extra=JSON.parse(card.dataset.aliases!) as string[];
    const fields=['h3','.english','.card-description'].map(selector=>card.querySelector(selector)!.textContent!);
    return {card,film:card.dataset.filmReady==='yes',lab:card.dataset.labReady==='yes',domains:card.dataset.domains!.split(' '),fields:[...fields,...extra].map(normalize)};
  });
  return {section,cards};
});

const params=new URLSearchParams(location.search);
let area=overview.find(a=>a.dataset.overview===params.get('area'))?.dataset.overview||'';
search.value=params.get('q')||'';
domain.value=params.get('domain')||'';
if(domain.selectedIndex<0)domain.selectedIndex=0;
films.checked=params.has('film');
labs.checked=params.has('lab');

function filter(initial=false){
  const q=search.value.trim();
  const query=queryMatcher(q);
  const dest=new URL(location.href);
  // Preserve old #area bookmarks on first load, but drop stale anchors after editing.
  if(!initial)dest.hash='';
  for(const [key,value] of Object.entries({q,area,domain:domain.value,film:films.checked?'1':'',lab:labs.checked?'1':''})){
    if(value)dest.searchParams.set(key,value);else dest.searchParams.delete(key);
  }
  const counts=new Map<string,number>();
  let count=0;
  for(const {section,cards} of groups){
    let subtotal=0;
    for(const {card,domains,fields,film,lab} of cards){
      const hidden=(films.checked&&!film)
        ||(labs.checked&&!lab)
        ||(!!domain.value&&!domains.includes(domain.value))
        ||!query.matches(fields);
      if(card.hidden!==hidden)card.hidden=hidden;
      if(!hidden)subtotal++;
    }
    section.hidden=subtotal===0||!!area&&area!==section.id;
    counts.set(section.id,subtotal);
    count+=subtotal;
  }
  counts.set('',count);
  layer.value=area;
  Array.from(layer.options).forEach((option,i)=>{
    option.textContent=labels[i]+' · '+(counts.get(option.value)??0);
  });
  for(const link of overview){
    const id=link.dataset.overview!;
    const next=new URL(dest);
    if(id)next.searchParams.set('area',id);else next.searchParams.delete('area');
    next.hash='';
    link.href=next.href;
    link.querySelector('strong')!.textContent=String(counts.get(id)??0);
    if(id===area)link.setAttribute('aria-current','true');else link.removeAttribute('aria-current');
  }
  depths.forEach(link=>link.search=dest.search);
  const n=counts.get(area)??0;
  total.textContent=n?'共 '+n+' 个词条':'没有匹配的词条';
  reset.hidden=!(area||q||domain.value||films.checked||labs.checked);
  expand.hidden=!q&&!!n;
  const globalParams=new URLSearchParams();
  if(q)globalParams.set('q',q);
  if(domain.value)globalParams.set('domain',domain.value);
  expand.search=globalParams.toString();
  if(dest.href!==location.href)history.replaceState(null,'',dest);
}
overview.forEach(link=>link.addEventListener('click',event=>{
  if(event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  area=link.dataset.overview!;
  filter();
}));
layer.addEventListener('change',()=>{area=layer.value;filter()});
reset.addEventListener('click',()=>{
  search.value=domain.value=area='';
  films.checked=labs.checked=false;
  filter();
  search.focus();
});
search.addEventListener('input',event=>{if(!(event as InputEvent).isComposing)filter()});
search.addEventListener('compositionend',()=>filter());
for(const control of [domain,films,labs])control.addEventListener('change',()=>filter());
controls.hidden=false;
filter(true);
