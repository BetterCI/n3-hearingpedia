/* Touch navigation, immersion and an adaptive display budget. */
'use strict';
class MobileControls {
  constructor({el,change,expand,put,label,toast}) {
    this.el=el;
    this.change=change;
    this.expand=expand;
    this.put=put;
    this.label=label;
    this.chart=el('chart');
    this.media=matchMedia('(max-width:900px), (pointer:coarse), (max-height:540px) and (orientation:landscape)');
    this.now=0;
    this.level=0;
    this.pressure=0;
    this.cool=0;
    this.media.addEventListener('change',()=>{this.level=0;this.wake();});
    el('previousView').onclick=()=>change(-1);
    el('nextView').onclick=()=>change(1);
    el('focusPlay').onclick=()=>el('play').click();
    el('focusSound').onclick=()=>el('mute').click();
    el('floatingMic').onclick=()=>el('mic').click();
    document.addEventListener('pointerdown',()=>this.wake(),{capture:true,passive:true});
    document.addEventListener('keydown',()=>this.wake(),{capture:true});
    document.addEventListener('pointermove',e=>{
      if(e.pointerType==='mouse' && this.active)this.wake();
    },{passive:true});
    document.addEventListener('pointerup',()=>this.wake(),{passive:true});
    this.setupOffline(toast);
  }
  get active(){return this.media.matches && document.body.classList.contains('expanded');}
  wake(){
    clearTimeout(this.hideTimer);
    document.body.classList.remove('immersed');
    if(!this.active)return;
    const hide=()=>{
      if(!this.active)return;
      if(!this.el('menu').hidden || document.querySelector('dialog[open]') ||
         this.el('mic').disabled || this.el('stage').matches(':focus-within') &&
         document.activeElement.matches(':focus-visible')){
        this.hideTimer=setTimeout(hide,1200);
        return;
      }
      document.body.classList.add('immersed');
    };
    this.hideTimer=setTimeout(hide,2900);
  }
  sync(audio,audition){
    const live=audio.src?.live,recording=!!live && audio.playing;
    const el=this.el;
    const mic=el('floatingMic');
    mic.setAttribute('aria-pressed',recording);
    this.label(mic,recording?'结束采集':'开启麦克风');
    this.put(mic,recording?'Square':'Mic');
    this.put(el('focusPlay'),audio.playing?'Pause':'Play');
    this.label(el('focusPlay'),audio.playing?'暂停':'播放');
    el('focusSound').hidden=live && !audition;
    this.put(el('focusSound'),audio.muted?'VolumeX':'Volume2');
    this.label(el('focusSound'),audio.muted?'开启声音':'静音');
  }
  start(e,point,draggable,count){
    if(e.pointerType!=='touch')return;
    if(count>1){this.finger=null;this.tap=null;return;}
    this.finger={...point,id:e.pointerId,at:performance.now(),
      edge:draggable && point.y>this.chart.clientHeight-Math.min(68,this.chart.clientHeight*.21),draggable};
  }
  end(e,p){
    if(e.pointerType!=='touch')return;
    const f=this.finger;
    this.finger=null;
    this.now=performance.now();
    if(!f || f.id!==e.pointerId || e.type==='pointercancel')return;
    const dx=p.x-f.x,dy=p.y-f.y;
    if((f.edge||!f.draggable) && this.now-f.at<850 && Math.abs(dx)>Math.min(85,this.chart.clientWidth*.17)
       && Math.abs(dx)>Math.abs(dy)*1.65) {
      this.tap=null;
      this.change(dx<0?1:-1);
      return;
    }
    if(Math.hypot(dx,dy)>12 || this.now-f.at>320){this.tap=null;return;}
    if(this.tap && this.now-this.tap.at<330 && Math.hypot(this.tap.x-p.x,this.tap.y-p.y)<34){
      this.tap=null;this.expand();
    }else this.tap={...p,at:this.now};
  }
  // Do not count transport pauses, hidden tabs or a single slow frame as load.
  measure(ms){
    if(!this.media.matches || ms>220 || ms<=0)return;
    this.pressure=ms>52?this.pressure+1:Math.max(0,this.pressure-1);
    this.cool=ms<39?this.cool+1:0;
    if(this.pressure>=10){this.level=Math.min(2,this.level+1);this.pressure=0;}
    if(this.cool>=95){this.level=Math.max(0,this.level-1);this.cool=0;}
  }
  async setupOffline(toast){
    const el=this.el;
    if(!document.querySelector('link[rel=manifest]') || !/^https?:$/.test(location.protocol))return;
    el('webHelp').hidden=false;
    window.addEventListener('beforeinstallprompt',e=>{
      e.preventDefault();
      const button=el('installApp');
      button.hidden=false;
      button.onclick=async()=>{
        button.hidden=true;
        await e.prompt();
      };
    });
    if(!window.isSecureContext || !('serviceWorker' in navigator))return;
    try {
      const registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
      if(!registration.active){
        const ready=await navigator.serviceWorker.ready;
        if(ready.scope===registration.scope && el('toast').hidden)toast('离线可用 · 可从浏览器菜单添加到主屏幕',3200);
      }
    }catch{
      el('webHelp').textContent='当前浏览器未开启离线缓存，可以在线使用。';
    }
  }
}
