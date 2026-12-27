import {queryMatcher} from '../lib/resource-search';

const root=document.querySelector<HTMLElement>('.topics')!;
const directory=root.querySelector<HTMLElement>('#topic-index')!;
const form=directory.querySelector('form')!;
const input=form.querySelector('input')!;
const clear=form.querySelector('button')!;
const tools=directory.querySelector<HTMLElement>('.topic-tools')!;
const filters=Array.from(tools.querySelectorAll('button'));
const count=tools.querySelector<HTMLElement>('#topic-count')!;
const empty=directory.querySelector<HTMLElement>('.topic-empty')!;
const panels=Array.from(root.querySelectorAll<HTMLElement>('.topic-section'));
const cards=Array.from(directory.querySelectorAll<HTMLAnchorElement>('.topic-card')).map(card=>({
  card, fields:card.dataset.terms!.split(' '),
}));
const originalTitle=document.title;
let group='all';
const nativePanels=CSS.supports('selector(:has(*))');
let lastCard:HTMLAnchorElement|undefined;

function filter(updateUrl=true){
  const {matches}=queryMatcher(input.value);
  let n=0;
  for(const {card,fields} of cards){
    card.hidden=(group!=='all'&&card.dataset.group!==group)||!matches(fields);
    if(!card.hidden)n++;
  }
  filters.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.filter===group)));
  count.textContent='共 '+n+' 个专题';
  empty.hidden=n!==0;
  clear.hidden=!input.value;
  if(updateUrl){
    const url=new URL(location.href);
    if(input.value.trim())url.searchParams.set('q',input.value.trim());
    else url.searchParams.delete('q');
    if(group==='all')url.searchParams.delete('group');
    else url.searchParams.set('group',group);
    history.replaceState(history.state,'',url);
  }
}

function sync(move=false){
  const params=new URLSearchParams(location.search);
  const requested=params.get('group');
  group=filters.some(b=>b.dataset.filter===requested)?requested!:'all';
  input.value=params.get('q')||'';
  filter(false);
  const current=panels.find(p=>'#'+p.id===location.hash);
  // A single visibility mechanism prevents an empty frame during hash changes.
  if(!nativePanels){
    directory.hidden=!!current;
    for(const panel of panels)panel.hidden=panel!==current;
  }
  document.title=current?current.querySelector('h1')!.textContent+' · '+originalTitle:originalTitle;
  if(!move)return;
  if(current){
    current.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
  }else if(lastCard&&!lastCard.hidden){
    lastCard.focus({preventScroll:true});
    lastCard.scrollIntoView({block:'nearest',behavior:'instant'});
  }else{
    window.scrollTo({top:0,behavior:'instant'});
  }
}

for(const {card} of cards)card.addEventListener('click',()=>{lastCard=card});
for(const button of filters)button.onclick=()=>{
  group=button.dataset.filter!;
  filter();
};
form.onsubmit=event=>{event.preventDefault();filter()};
form.onreset=event=>{
  event.preventDefault();
  input.value='';
  filter();
  input.focus();
};
input.addEventListener('input',()=>filter());
empty.querySelector('button')!.onclick=()=>{
  group='all';
  form.reset();
};
form.hidden=false;
tools.hidden=false;
sync();
window.addEventListener('hashchange',()=>sync(true));
window.addEventListener('pageshow',()=>sync());
