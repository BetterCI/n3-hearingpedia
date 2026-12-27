import {prepare,rank,type Resource} from '../lib/resource-search';
import {highlight} from './search-text';

const dialog=document.querySelector<HTMLDialogElement>('#quick-search')!;
const trigger=document.querySelector<HTMLAnchorElement>('.header-search')!;
const query=dialog.querySelector<HTMLInputElement>('#quick-query')!;
const all=dialog.querySelector<HTMLAnchorElement>('#quick-all')!;
const status=dialog.querySelector<HTMLElement>('#quick-status')!;
const hint=status.textContent;
const searchPage=document.querySelector<HTMLInputElement>('#find-input');
let catalog:Promise<ReturnType<typeof prepare>[]>|undefined;

function loadCatalog(){
  // Keep this request off the critical path on articles, labs and the home page.
  return catalog??=fetch(dialog.dataset.index!).then(async response=>{
    if(!response.ok)throw new Error('Search index unavailable');
    const rows:Resource[]=await response.json();
    return rows.map(prepare);
  }).catch(error=>{catalog=undefined;throw error});
}

function suggest(input:HTMLInputElement,id:string){
  const list=document.getElementById(id)!;
  const inDialog=input===query;
  let selected=-1, version=0;
  input.setAttribute('role','combobox');
  input.setAttribute('aria-autocomplete','list');
  input.setAttribute('aria-controls',id);
  function hide(){
    version++;
    list.hidden=true;
    selected=-1;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
  }
  hide();
  function option(type:string,title:string,href:string,term:string){
    const a=document.createElement('a');
    a.href=href;
    a.id=id+'-'+list.childElementCount;
    a.tabIndex=-1;
    a.setAttribute('role','option');
    a.setAttribute('aria-selected','false');
    const label=document.createElement('span'),name=document.createElement('strong');
    label.textContent=type;
    highlight(name,title,term);
    a.append(label,name);
    list.append(a);
  }
  async function update(){
    hide();
    const ticket=version;
    const q=input.value.trim();
    const target=trigger.href+(q?'?q='+encodeURIComponent(q):'');
    if(inDialog){
      all.href=target;
      status.textContent=q?'正在检索…':hint;
    }
    if(!q)return;
    let rows:Resource[];
    try{
      rows=rank(await loadCatalog(),q);
    }catch{
      if(inDialog&&ticket===version)status.textContent='建议暂时不可用，请按回车进入全站搜索。';
      return;
    }
    if(ticket!==version)return;
    list.replaceChildren();
    for(const row of rows.slice(0,5))option(row.type,row.title,row.href,q);
    if(!inDialog)option('搜索',rows.length?'查看全部结果及正文':'在全站正文中查找',target,'');
    else status.textContent=rows.length?'目录匹配 '+rows.length+' 项 · 按回车可检索正文':'目录中未找到，按回车检索正文。';
    if(!list.childElementCount)return;
    list.hidden=false;
    list.scrollTop=0;
    input.setAttribute('aria-expanded','true');
  }
  input.addEventListener('keydown',event=>{
    if(event.isComposing)return;
    if(event.key==='Escape'){
      if(!inDialog&&!list.hidden){event.preventDefault();hide()}
      else if(inDialog){event.preventDefault();dialog.close()}
      return;
    }
    if(list.hidden)return;
    if(event.key==='Enter'&&selected>=0){
      event.preventDefault();
      (list.children[selected] as HTMLAnchorElement).click();
      return;
    }
    if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
    event.preventDefault();
    list.children[selected]?.setAttribute('aria-selected','false');
    const size=list.childElementCount;
    selected=event.key==='ArrowDown'?(selected+1)%size:selected<=0?size-1:selected-1;
    const active=list.children[selected];
    active.setAttribute('aria-selected','true');
    input.setAttribute('aria-activedescendant',active.id);
    active.scrollIntoView({block:'nearest'});
  });
  input.addEventListener('input',event=>{if(!(event as InputEvent).isComposing)void update()});
  input.addEventListener('compositionstart',hide);
  input.addEventListener('compositionend',update);
  input.addEventListener('focus',update);
  if(inDialog){
    dialog.addEventListener('close',hide);
    list.addEventListener('click',()=>dialog.close());
  }else{
    const wrapper=input.closest('.hero-lookup')!;
    document.addEventListener('pointerdown',event=>{if(!wrapper.contains(event.target as Node))hide()});
    wrapper.addEventListener('focusout',event=>{
      if(event instanceof FocusEvent&&event.relatedTarget&&!wrapper.contains(event.relatedTarget as Node))hide();
    });
    list.addEventListener('click',hide);
  }
}
const hero=document.querySelector<HTMLInputElement>('#hero-query');
if(hero)suggest(hero,'hero-options');
function openSearch(){
  if(searchPage){searchPage.focus();searchPage.select();return}
  const menu=document.querySelector<HTMLButtonElement>('.menu-toggle[aria-expanded=true]');
  menu?.click();
  dialog.showModal();
  query.focus();
  query.select();
}
if(typeof dialog.showModal==='function'){
  suggest(query,'quick-options');
  trigger.setAttribute('aria-keyshortcuts','Control+k Meta+k');
  const hintKey=trigger.querySelector('kbd');
  const shortcut=/Macintosh|iPhone|iPad/.test(navigator.userAgent)?'⌘ K':'Ctrl K';
  if(hintKey){hintKey.textContent=shortcut;hintKey.hidden=false}
  trigger.title='全站搜索 ('+shortcut+')';
  if(!searchPage)trigger.setAttribute('aria-haspopup','dialog');
  trigger.addEventListener('click',event=>{
    if(event.button||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
    event.preventDefault();
    openSearch();
  });
  document.addEventListener('keydown',event=>{
    if(event.defaultPrevented||event.isComposing||event.altKey||event.shiftKey||!(event.metaKey||event.ctrlKey)
      ||event.key.toLowerCase()!=='k'||document.querySelector('dialog[open]'))return;
    event.preventDefault();
    openSearch();
  });
  dialog.querySelector('.quick-title button')!.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
  });
}
