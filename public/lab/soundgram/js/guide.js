/* Shared, read-only, contextual guides for every SoundGram document. */
'use strict';
const SoundGuide=(()=>{
  function el(tag,cls,value){
    const item=document.createElement(tag);
    if(cls)item.className=cls;
    if(value!=null)item.textContent=value;
    return item;
  }
  function block(title,copy,cls){
    const section=el('section',cls);
    section.append(el('h3',null,title),el('p',null,copy));
    return section;
  }
  function mount({dialog,close,more,extraLabel,read}){
    const header=el('section','sg-top'),heading=el('div','sg-titles');
    const title=el('h2'),subtitle=el('span'),art=el('div','sg-art');
    title.id='sg-heading';art.setAttribute('aria-hidden','true');
    heading.append(title,subtitle);
    close.classList.add('sg-close');close.setAttribute('aria-label','关闭说明');
    close.onclick=()=>dialog.close();
    header.append(art,heading,close);
    const nav=el('section','sg-tabs');
    nav.setAttribute('role','tablist');nav.setAttribute('aria-label','说明内容');
    const pages=[el('section'),el('section'),more];
    const tabs=['使用方法','原理解析',extraLabel].map((name,i)=>{
      const b=el('button',null,name),tabPanel=pages[i];
      b.type='button';b.id='sg-tab-'+i;b.setAttribute('role','tab');
      tabPanel.id='sg-page-'+i;tabPanel.tabIndex=0;tabPanel.classList.add('sg-page');
      tabPanel.setAttribute('role','tabpanel');tabPanel.setAttribute('aria-labelledby',b.id);
      b.setAttribute('aria-controls',tabPanel.id);b.onclick=()=>select(i);
      b.onkeydown=e=>{
        const pos={ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3,Home:0,End:2}[e.key];
        if(pos===undefined)return;
        e.preventDefault();select(pos);
      };
      nav.append(b);
      return b;
    });
    dialog.classList.add('sg-guide');
    dialog.setAttribute('aria-labelledby',title.id);
    dialog.replaceChildren(header,nav,...pages);
    function select(i){
      tabs.forEach((t,k)=>{
        t.setAttribute('aria-selected',String(i===k));
        t.tabIndex=i===k?0:-1;
        pages[k].hidden=i!==k;
      });
      pages[i].scrollTop=0;
      if(dialog.open)tabs[i].focus({preventScroll:true});
    }
    // Keep the close button and the three tabs stationary, even when the manual is long.
    function fit(){
      if(!dialog.open)return;
      const selection=pages.findIndex(page=>!page.hidden);
      const scroll=pages[selection].scrollTop;
      dialog.style.height='';
      let height=0;
      for(let i=0;i<2;i++){
        pages.forEach((page,k)=>page.hidden=i!==k);
        height=Math.max(height,dialog.offsetHeight);
      }
      dialog.style.height=height+'px';
      pages.forEach((page,k)=>page.hidden=selection!==k);
      pages[selection].scrollTop=scroll;
    }
    window.addEventListener('resize',fit);
    let pressedOutside=false,opener;
    function outside(e){
      const r=dialog.getBoundingClientRect();
      return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);
    }
    dialog.onpointerdown=e=>{pressedOutside=outside(e)};
    dialog.onclick=e=>{if(pressedOutside&&outside(e))dialog.close()};
    dialog.addEventListener('close',()=>{
      if(!dialog.open&&opener?.isConnected)opener.focus({preventScroll:true});
    });
    function open(trigger,section=0){
      // Read on demand. Changing tabs never touches the audio source, parameters or drawing.
      const g=read();
      opener=trigger;
      title.textContent=g.name;subtitle.textContent=g.en;
      art.replaceChildren();
      if(g.art instanceof HTMLCanvasElement){
        const canvas=el('canvas');
        canvas.width=g.art.width;canvas.height=g.art.height;
        canvas.getContext('2d').drawImage(g.art,0,0);
        art.append(canvas);
      }else if(g.art)art.append(g.art.cloneNode(true));
      else art.append(el('b',null,'n³'));
      const steps=el('ol','sg-steps');
      for(const step of g.steps)steps.append(el('li',null,step));
      const now=el('div','sg-values');
      now.append(el('span',null,'当前设置'),el('strong',null,g.current));
      pages[0].replaceChildren(el('p','sg-lede',g.summary),now,steps,block('试一试',g.experiment,'sg-tip'));
      const theory=g.theory.map(([name,description])=>block(name,description,'sg-section'));
      const formula=el('section','sg-equation');
      formula.append(el('strong',null,g.equation),el('p',null,g.explain));
      pages[1].replaceChildren(formula,...theory,block('读图提示',g.note,'sg-tip'));
      select(section);pressedOutside=false;
      if(!dialog.open)dialog.showModal();
      fit();
      tabs[section].focus({preventScroll:true});
    }
    function bind(trigger,section=0){
      trigger.setAttribute('aria-haspopup','dialog');
      trigger.setAttribute('aria-controls',dialog.id);
      trigger.onclick=()=>open(trigger,section);
    }
    return {open,bind};
  }
  return {mount};
})();
