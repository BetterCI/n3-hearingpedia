'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24">' + window.glyphs[name] + '</svg>';
  const put = (el,name) => { el.innerHTML = '<i>'+icon(name)+'</i>'; };
  const label = (el,name,tip=name) => { el.setAttribute('aria-label',name); el.title=tip; };
  const setPressed = (node,on) => node.setAttribute('aria-pressed',on);
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));

  const defaults = {
    fft:4096, window:'Hann', range:88, span:6, scale:'erb', limit:16000, palette:'极光',
    mesh:'mesh', smooth:2, glow:0.62, maxima:8, rate:900, pulseSpan:500,
    atomRate:160, atomPeaks:4, atomSigma:3, atomSpan:2,
    orbitLow:100, orbitHigh:12000, morphPeriod:6, morphAuto:true,
    labSpan:3, labTop:8000, cycles:9, reFFT:1024, pitchBand:'50-1200', yinGate:.22,
    lag:1.25, delaySpan:60, average:.2, rpSpan:40, dim:3, eps:.5, rpStyle:'distance',
    waveSpan:50, channels:'stereo', waveGain:1, bars:'bars', phaseSpan:120, phaseGain:1.5, trail:1
  };
  const cfg = {...defaults};
  // Key, compact label, dialog label, available choices.
  const settings = {
    fft:['FFT','FFT 点数',[512,1024,2048,4096,8192]],
    window:['窗函数','窗函数',['Hann','Hamming','Blackman']],
    range:['动态范围','动态范围',[48,64,80,88,96,112,120].map(n=>[n,n+' dB'])],
    span:['时长','显示时长',[2,4,6,8,12].map(n=>[n,n+' s'])],
    scale:['频率','频率刻度',[['erb','ERB'],['log','对数'],['linear','线性']]],
    limit:['频率上限','频率上限',[4000,8000,12000,16000,20000].map(n=>[n,n/1000+' kHz'])],
    mesh:['样式','曲面样式',[['mesh','网格'],['lines','线框']]],
    smooth:['平滑','频率平滑',[[0,'关闭'],[1,'低'],[2,'中'],[4,'高']]],
    glow:['辉光','辉光强度',[[0,'关闭'],[.32,'低'],[.62,'中'],[1,'高']]],
    maxima:['峰值数','每周期峰值数',[4,6,8,10,12,16,22].map(n=>[n,n+' / 22'])],
    rate:['速率','刺激周期速率',[500,900,1000,1200,1800].map(n=>[n,n+' Hz'])],
    pulseSpan:['时长','电极图时长',[10,25,50,100,250,500,1000,2000].map(n=>[n,n+' ms'])],
    atomRate:['原子率','标称原子率',[40,80,120,160,240,320,400,640].map(n=>[n,n+' /s'])],
    atomPeaks:['峰值','每帧峰值数',[1,2,4,8,16,32].map(n=>[n,n+' / 32'])],
    atomSpan:['时长','原子语音时间窗',[.25,.5,1,2,4,6].map(n=>[n,n+' s'])],
    atomSigma:['宽度','高斯包络 σ',[1,2,3,4,6,8].map(n=>[n,n+' ms'])],
    morphPeriod:['变形间隔','自动变形间隔',[3,4,6,8,12,20].map(n=>[n,n+' s'])],
    labSpan:['时长','时频图时长',[1,2,3,4,6].map(n=>[n,n+' s'])],
    labTop:['上限','分析频率上限',[2000,4000,8000,16000].map(n=>[n,n/1000+' kHz'])],
    cycles:['周期数','Morlet 周期数',[6,9,12,18]],
    reFFT:['FFT','重分配 FFT 点数',[512,1024,2048,4096]],
    pitchBand:['基频','基频搜索范围',['30-400','50-1200','75-600','120-2000'].map(s=>[s,s.replace('-','–')+' Hz'])],
    yinGate:['阈值','YIN 差分阈值',[.05,.1,.15,.22,.3,.4,.5]],
    lag:['延迟','嵌入延迟 τ',[.1,.25,.5,.75,1,1.25,1.5,2.5,5,10].map(n=>[n,n+' ms'])],
    delaySpan:['轨迹','轨迹时长',[10,25,40,60,100,150,250].map(n=>[n,n+' ms'])],
    average:['平滑','相图滑动平均',[0,.1,.2,.4,.8,1.5].map(n=>[n,n?n+' ms':'关闭'])],
    rpSpan:['时长','递归时间窗',[10,20,40,80,160,320].map(n=>[n,n+' ms'])],
    dim:['维数','递归嵌入维数',[2,3,4,5,6]],
    eps:['阈值 ε','递归阈值 ε',[.1,.2,.3,.4,.5,.65,.8,1,1.25]],
    rpStyle:['样式','递归着色',[['distance','距离'],['binary','二值']]],
    waveSpan:['时长','波形时长',[5,10,20,50,100,200,500,1000].map(n=>[n,n+' ms'])],
    channels:['声道','波形声道',[['stereo','双声道'],['mono','混合单声道']]],
    waveGain:['增益','波形显示增益',[1,2,4,8].map(n=>[n,n+'×'])],
    bars:['样式','频谱样式',[['bars','柱状'],['line','曲线']]],
    phaseSpan:['时长','相位图时长',[20,50,120,250,500].map(n=>[n,n+' ms'])],
    phaseGain:['增益','相位图显示增益',[1,1.5,2,4,8].map(n=>[n,n+'×'])],
    trail:['余辉','星环余辉时长',[.25,.5,1,2,4].map(n=>[n,n+' s'])]
  };
  const groups = [
    ['频谱分析',['fft','window','range','span','scale','limit']],
    ['3D 声谱图',['mesh','smooth','glow']],
    ['ACE 电极图 · 教学模拟',['maxima','rate','pulseSpan']],
    ['原子语音 · ASM 演示',['atomRate','atomPeaks','atomSigma','atomSpan']],
    ['波形与频谱',['waveSpan','channels','waveGain','bars']],
    ['立体声相位图',['phaseSpan','phaseGain']],['星环频谱',['trail']],
    ['幻变星环',['band','morphPeriod']],
    ['数学探索 · 时频与基频',['labSpan','labTop','cycles','reFFT','pitchBand','yinGate']],
    ['数学探索 · 延迟相图与递归图',['lag','delaySpan','average','rpSpan','dim','eps','rpStyle']]
  ];
  const modes = [
    ['three','3D 声谱图','STFT 3D',['fft','span','scale']],
    ['two','2D 声谱图','STFT 2D',['fft','span','scale']],
    ['ace','电极刺激图','ACE Electrodogram',['maxima','pulseSpan','rate']],
    ['flow','流光声谱','Spectral Flow',['fft','span','scale']],
    ['wave','时域波形','Waveform',['waveSpan','channels','waveGain']],
    ['spectrum','实时频谱','Spectrum',['fft','scale','bars']],
    ['mel','梅尔声谱图','Mel Spectrogram',['fft','span','range']],
    ['chroma','色度图','Chromagram',['fft','span','range']],
    ['phase','相位图','Vectorscope',['phaseSpan','phaseGain']],
    ['orbit','星环频谱','Spectral Orbit',['fft','trail','scale']],
    ['atomic','原子语音','Atomic Speech',['atomRate','atomPeaks','atomSpan']],
    ['morph','幻变星环','Morphing Orbit',['band','morphPeriod']],
    ['wavelet','小波声谱','Morlet CWT',['cycles','labTop','labSpan']],
    ['reassigned','重分配谱','Reassigned STFT',['reFFT','labTop','labSpan']],
    ['pitch','基频轨迹','YIN Pitch',['pitchBand','yinGate','labSpan']],
    ['delay','延迟相图','Delay Portrait',['lag','delaySpan','average']],
    ['recurrence','递归图','Recurrence Plot',['eps','rpSpan','rpStyle']]
  ];
  const lab={
    wavelet:['W','多尺度分析','低频使用长窗，高频使用短窗。换成对数扫频，比较不同周期数下的亮带宽度。'],
    reassigned:['T','时频重分配','散布在多个频点的能量重新聚集到估计位置。用短促的声音观察竖线，用持续的声音观察横线。'],
    pitch:['Y','周期与基频','白线标记估计的基频，背景显示各个周期的匹配程度。试着对麦克风哼一个滑音。'],
    delay:['D','延迟坐标','把同一段声音错开两个时间间隔，作为空间坐标。拖动旋转，比较纯音和噪声的轨迹。'],
    recurrence:['C','状态的重复','亮点表示两个时刻的状态接近。调节阈值 ε，观察重复结构与斜线的变化。']
  };
  let lastClassic='three',lastLab='wavelet';
  const audio = new AudioEngine();
  const renderer = new Graphics.Renderer($('chart'),$('probe'));
  let mode, dirty=true, frozen=null, pointer=null, toastTimer, menuButton;
  let preview=null, lastFile=null, pendingMic=false;
  let audition=null, auditionRequest=0;
  const demoNames = { demo:'Aurora Drift', sweep:'对数扫频', sine:'1 kHz 纯音', noise:'粉红噪声', harmonics:'谐波滑音', duffing:'杜芬振子' };
  const experiments={wavelet:'sweep',reassigned:'harmonics',pitch:'harmonics',delay:'duffing',recurrence:'duffing'};
  const viewSource = () => frozen?.src || audio.src;
  const resetData = () => {
    stopAudition();
    if (audio.src) renderer.setSource(viewSource(),cfg);
    dirty=true;
  };
  function toast(message,delay=2800) {
    clearTimeout(toastTimer);
    $('toast').textContent=message;
    $('toast').hidden=false;
    toastTimer=setTimeout(()=>$('toast').hidden=true,delay);
  }
  function failure(e) {
    const why = {
      NotAllowedError:'请在浏览器中允许麦克风访问，然后重新选择麦克风',
      NotFoundError:'未找到可用的麦克风',
      NotReadableError:'麦克风正忙，请检查系统音频输入设备',
      EncodingError:'无法解码该文件，请尝试 WAV、MP3 或其他浏览器支持的音频'
    };
    toast(why[e.name] || e.message || '音频载入失败',4600);
  }
  const floorHz=20, ceilingHz=()=>Math.min(20000,Math.floor((audio.src?.rate || 48000)/2));
  const sliderPos=hz=>Math.log(hz/floorHz)/Math.log(ceilingHz()/floorHz);
  function syncBand(editing=null) {
    const maxHz=ceilingHz();
    cfg.orbitHigh=DSP.clamp(cfg.orbitHigh,floorHz+1,maxHz);
    cfg.orbitLow=DSP.clamp(cfg.orbitLow,floorHz,cfg.orbitHigh-1);
    for(const ui of document.querySelectorAll('.band-editor')){
      for(const key of ['orbitLow','orbitHigh']){
        const low=key==='orbitLow';
        const value=cfg[key], pos=sliderPos(value);
        const box=ui.querySelector('input[data-key='+key+']');
        box.min=low?floorHz:cfg.orbitLow+1;
        box.max=low?cfg.orbitHigh-1:maxHz;
        if(box!==editing) box.value=value;
        const thumb=ui.querySelector('[data-thumb='+key+']');
        thumb.value=Math.round(pos*10000);
        thumb.setAttribute('aria-valuetext',value+' Hz');
        ui.style.setProperty(low?'--low':'--high',pos*100+'%');
      }
    }
    dirty=true;
  }
  function bandEditor() {
    const ui=document.createElement('div');
    ui.className='band-editor';
    ui.innerHTML='<span>频段</span>'+
      '<label><input type="number" inputmode="numeric" data-key="orbitLow" aria-label="幻变星环频率下限">Hz</label>'+
      '<div class="band-track"><input type="range" data-thumb="orbitLow" aria-label="拖动频率下限" min="0" max="10000">'+
      '<input type="range" data-thumb="orbitHigh" aria-label="拖动频率上限" min="0" max="10000"></div>'+
      '<label><input type="number" inputmode="numeric" data-key="orbitHigh" aria-label="幻变星环频率上限">Hz</label>';
    const track=ui.querySelector('.band-track');
    const update=(key,hz)=>{
      cfg[key]=key==='orbitLow'?Math.min(hz,cfg.orbitHigh-1):Math.max(hz,cfg.orbitLow+1);
      syncBand();
    };
    for(const box of ui.querySelectorAll('input[type=number]')){
      box.oninput=()=>{
        if(box.value && box.validity.valid){
          cfg[box.dataset.key]=Number(box.value);
          syncBand(box);
        }
      };
      box.onblur=()=>update(box.dataset.key,box.value?Math.round(Number(box.value)):cfg[box.dataset.key]);
      box.onkeydown=e=>{if(e.key==='Enter') box.blur();};
    }
    const fromPos=p=>Math.round(floorHz*(ceilingHz()/floorHz)**DSP.clamp(p));
    for(const thumb of track.children){
      thumb.oninput=()=>update(thumb.dataset.thumb,fromPos(thumb.value/10000));
      thumb.onkeydown=e=>{
        const direction={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key];
        if(!direction) return;
        e.preventDefault();
        const key=thumb.dataset.thumb;
        update(key,cfg[key]+direction*(e.shiftKey?100:1));
      };
    }
    let moving;
    track.onpointerdown=e=>{
      if(e.target!==track)return;
      const rect=track.getBoundingClientRect(),pos=(e.clientX-rect.left)/rect.width;
      const mid=(sliderPos(cfg.orbitLow)+sliderPos(cfg.orbitHigh))/2;
      moving=pos<=mid?'orbitLow':'orbitHigh';
      track.setPointerCapture(e.pointerId);
      update(moving,fromPos(pos));
    };
    track.onpointermove=e=>{
      if(!moving || !track.hasPointerCapture(e.pointerId))return;
      const rect=track.getBoundingClientRect();
      update(moving,fromPos((e.clientX-rect.left)/rect.width));
    };
    track.onlostpointercapture=()=>{moving=null;};
    return ui;
  }
  function control(key,compact) {
    if(key==='band') return bandEditor();
    const [short,long,choices] = settings[key];
    const row=document.createElement('label');
    row.className=compact?'quick-item':'option-row';
    row.textContent=compact?short:long;
    const el=document.createElement('select');
    el.setAttribute('aria-label',long); el.dataset.key=key;
    for (const item of choices) {
      const [value,name]=Array.isArray(item)?item:[item,item];
      el.add(new Option(name,value,false,cfg[key]===value));
    }
    el.onchange=()=>{
      cfg[key] = typeof defaults[key] === 'number' ? Number(el.value) : el.value;
      document.querySelectorAll('select[data-key="'+key+'"]').forEach(other=>other.value=el.value);
      if(key==='morphPeriod') renderer.morph.clock=0;
      else resetData();
    };
    row.append(el);
    return row;
  }
  function makeOptions() {
    $('allSettings').replaceChildren();
    for (const [title,keys] of groups) {
      const h=document.createElement('h3');
      h.textContent=title;
      $('allSettings').append(h,...keys.map(key=>control(key,false)));
    }
    syncBand();
  }
  function setPalette(name) {
    cfg.palette=name;
    $('paletteLabel').textContent=name;
    $('colors').querySelector('.gradient').style.background=swatch(name);
    resetData();
  }
  const swatch = key=>'linear-gradient(90deg,'+Graphics.palettes[key].join(',')+')';
  const spatial = () => mode==='three' || mode==='flow' || mode==='delay';
  $('baseGroup').onclick=()=>selectMode(lastClassic);
  $('mathGroup').onclick=()=>selectMode(lastLab);
  $('labDemo').onclick=()=>chooseClip(experiments[mode]);
  const guide=SoundGuide.mount({
    dialog:$('manual'),close:$('manual').querySelector('.close'),more:$('manual').querySelector('.copy'),
    extraLabel:'通用帮助',
    read(){
      const [, ,en]=modes.find(([key])=>key===mode);
      const art=$('modes').querySelector('[data-mode="'+mode+'"] canvas');
      return {name:$('title').textContent,en,art,...chartGuide(mode,cfg,viewSource()?.rate)};
    }
  });
  guide.bind($('modeHelp'));
  guide.bind($('labHelp'));
  guide.bind($('help'));
  function selectMode(key) {
    stopAudition();
    touches.clear();drag=null;
    mode=key; pointer=null;
    renderer.isFlow=key==='flow';
    renderer.isDelay=key==='delay';
    const math=!!lab[key];
    $('sidebar').classList.toggle('lab',math);
    $('labNote').hidden=!math;
    setPressed($('baseGroup'),!math);
    setPressed($('mathGroup'),math);
    if(math) {
      lastLab=key;
      const [hotkey,caption,desc]=lab[key];
      $('labKey').textContent=hotkey;
      $('labName').textContent=caption;
      $('labText').textContent=desc;
      $('labDemo').querySelector('span').textContent='试用'+demoNames[experiments[key]];
    } else lastClassic=key;
    const [,title,,keys]=modes.find(m=>m[0]===key);
    for(const child of $('modes').children) {
      const active=child.dataset.mode===key;
      child.hidden=(!!lab[child.dataset.mode]||!!instruments[child.dataset.mode])!==math;
      setPressed(child,active);
      if(active && innerWidth<=900) child.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    $('title').textContent=mode==='ace'?'ACE 电极图':title;
    label($('modeHelp'),$('title').textContent+'的使用方法与原理','查看'+$('title').textContent+'说明 (?)');
    label($('help'),'使用说明','查看当前图谱说明与通用帮助 (?)');
    $('quick').replaceChildren(...keys.map(key=>control(key,true)));
    $('quick').classList.toggle('morph-quick',mode==='morph');
    $('chart').classList.toggle('three',spatial() || mode==='morph');
    $('chart').setAttribute('aria-label',title);
    $('hint3d').hidden=!spatial(); $('ace-note').hidden=mode!=='ace';
    $('atomTools').hidden=mode!=='atomic';
    $('space').classList.toggle('with-atoms',mode==='atomic');
    mobile.wake();
    $('morphTools').hidden=mode!=='morph';
    $('peakLabel').textContent=mode==='morph'?'带内峰值':mode==='pitch'?'基频 F0':'峰值频率';
    if(mode==='morph') {
      syncBand(); setPressed($('morphAuto'),cfg.morphAuto);
    }
    dirty=true;
  }
  // Independent audio instruments open in a dialog outside the swipe cycle.
  const instruments={
    cosmos:{name:'声音宇宙',en:'Sonic Cosmos',key:'U',file:'SonicCosmos.html',button:'launchCosmos'},
    knots:{name:'声音纽结',en:'Sonic Knots',key:'K',file:'SonicKnots.html',button:'launchKnots'}
  };
  const separate=Object.entries(instruments).map(([id,{name,en}])=>[id,name,en]);
  for(const [index,[id,name,en]] of [...modes,...separate].entries()) {
    const el=document.createElement('button');
    el.type='button'; el.className='mode'; el.dataset.mode=id;
    el.innerHTML='<canvas aria-hidden="true"></canvas><span><strong>'+name+'</strong><small>'+en+'</small></span>';
    const shortcut=lab[id]?.[0] || instruments[id]?.key || (id==='atomic'?'A':id==='morph'?'V':(index+1)%10);
    el.title=name+' · '+en+' ('+shortcut+')';
    el.setAttribute('aria-keyshortcuts',String(shortcut));
    el.setAttribute('aria-label',name+' '+en);
    Graphics.thumbnail(el.firstElementChild,id);
    el.onclick=()=>instruments[id]?openModule(id):selectMode(id);
    if(instruments[id]){
      el.id=instruments[id].button;
      el.setAttribute('aria-haspopup','dialog');
      $('modes').insertBefore(el,$('modes').querySelector('[data-mode="reassigned"]'));
    }else if(id==='atomic') $('modes').insertBefore(el,$('modes').children[4]);
    else $('modes').append(el);
  }
  $('collapse').onclick=()=>{
    const compact=document.body.classList.toggle('compact');
    put($('collapse'),compact?'PanelLeftOpen':'PanelLeftClose');
    label($('collapse'),compact?'展开模式栏':'收起模式栏');
  };

  function closeMenu() {
    menuButton?.setAttribute('aria-expanded',false);
    menuButton=null; $('menu').hidden=true;
  }
  function menu(anchor,entries,current,select) {
    const same=menuButton===anchor;
    closeMenu(); if(same) return;
    menuButton=anchor; anchor.setAttribute('aria-expanded',true);
    const list=$('menu'); list.replaceChildren();
    for (const [key,text,decoration] of entries) {
      const item=document.createElement('button');
      item.setAttribute('role','menuitemradio');
      item.setAttribute('aria-checked',key===current);
      const caption=document.createElement('span');
      caption.textContent=text;
      item.innerHTML=decoration;
      item.append(caption);
      item.insertAdjacentHTML('beforeend','<i>'+icon('Check')+'</i>');
      item.onclick=()=>{closeMenu();select(key);anchor.focus({preventScroll:true});};
      list.append(item);
    }
    list.hidden=false;
    const r=anchor.getBoundingClientRect();
    const top=r.bottom+7+list.offsetHeight>innerHeight-10?r.top-7-list.offsetHeight:r.bottom+7;
    list.style.left=DSP.clamp(r.left,8,innerWidth-8-list.offsetWidth)+'px';
    list.style.top=Math.max(8,top)+'px';
    (list.querySelector('[aria-checked=true]')||list.firstElementChild).focus({preventScroll:true});
  }
  document.addEventListener('pointerdown',e=>{
    if(menuButton && !$('menu').contains(e.target) && !menuButton.contains(e.target)) closeMenu();
  });
  $('colors').onclick=()=>menu($('colors'),Object.keys(Graphics.palettes).map(k=>[k,k,'<span class="gradient" style="background:'+swatch(k)+'"></span>']),cfg.palette,setPalette);
  $('settings').onclick=()=>{makeOptions();$('options').showModal();$('options').scrollTop=0;};
  $('defaults').onclick=()=>{
    Object.assign(cfg,defaults);
    makeOptions();selectMode(mode);setPalette(cfg.palette);renderer.reset();renderer.morph.reset();
  };
  document.querySelectorAll('#options .close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  document.querySelectorAll('dialog:not(.sg-guide)').forEach(dialog=>{
    dialog.addEventListener('click',event=>{
      const r=dialog.getBoundingClientRect();
      if(event.target===dialog && (event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)) dialog.close();
    });
  });

  function setStatus() {
    const status=$('status');
    status.classList.toggle('hold',!!frozen||!audio.playing);
    status.lastElementChild.textContent=audition?'对听':frozen?'冻结':audio.playing?'LIVE':'暂停';
    setPressed($('freeze'),!!frozen);
    label($('freeze'),frozen?'恢复图谱':'冻结图谱',frozen?'恢复图谱 (F)':'冻结图谱 (F)');
    dirty=true;
  }
  function freeze() {
    if(!audio.src) return;
    if (frozen) frozen=null;
    else {
      let src=audio.src;
      if(src.live) {
        const l=src.l.slice();
        src={...src,l,r:l};
      }
      frozen={src,time:audio.time()};
    }
    resetData();setStatus();
  }
  $('freeze').onclick=freeze;
  audio.beforeSource=stopAudition;
  audio.onloop=()=>{
    frozen=null;resetData();setStatus();
  };
  audio.onsource=()=>{
    const src=audio.src, live=!!src.live;
    syncBand();
    frozen=null;preview=null;
    if(!live) lastFile=src.kind;
    resetData();
    $('name').textContent=src.name;
    $('clip').title=src.name+' · 切换音频';
    $('meta').textContent=(src.rate/1000)+' kHz · '+(src.l===src.r?'单声道':'立体声');
    Graphics.artwork($('cover'),src.kind);
    setPressed($('demo'),!live && src.kind!=='file');
    setPressed($('mic'),live);setPressed($('import'),src.kind==='file');
    $('sound').hidden=$('prev').hidden=$('next').hidden=$('loop').hidden=$('seek').hidden=live;
    $('stopMic').hidden=!live;
    document.querySelector('.player-tail .separator').hidden=live;
    $('duration').textContent=live?'MIC':timeText(src.duration);
    $('seek').max=live?1:src.duration;
    $('seekPreview').hidden=true;
  };
  audio.onstate=()=>{
    const {playing,muted,volume}=audio;
    put($('play'),playing?'Pause':'Play');
    const action=playing?'暂停':'播放';
    label($('play'),action,action+' (空格)');
    put($('mute'),muted?'VolumeX':volume<.45?'Volume1':'Volume2');
    label($('mute'),muted?'开启声音':'静音',muted?'开启声音 (M)':'静音 (M)');
    $('volume').value=muted?0:Math.round(100*volume);
    $('volume').style.setProperty('--level',$('volume').value+'%');
    setPressed($('loop'),audio.loop);
    mobile.sync(audio,audition);
    setStatus();
  };
  $('play').onclick=()=>{stopAudition();audio.toggle().catch(failure);};
  const changeVolume=v=>{
    if(audition) audition.restoreMute=false;
    audio.setVolume(v).catch(failure);
  };
  $('mute').onclick=()=>changeVolume(audio.muted?audio.volume:0);
  $('volume').oninput=()=>changeVolume(Number($('volume').value)/100);
  $('loop').onclick=()=>{ if(audio.src && !audio.src.live) audio.toggleLoop(); };
  function chooseClip(kind) {
    if(kind==='file' && !audio.clips.has('file')) return;
    audio.demo(kind);
  }
  function demoMenu(anchor,includeFile) {
    const entries=Object.entries(demoNames).map(([k,name])=>[k,name,'<i>'+icon(k==='demo'?'Music2':'AudioLines')+'</i>']);
    if(includeFile && audio.clips.has('file')) entries.push(['file',audio.clips.get('file').name,'<i>'+icon('FolderOpen')+'</i>']);
    menu(anchor,entries,audio.src?.kind,chooseClip);
  }
  $('demo').onclick=()=>{
    if(audio.src?.live || audio.src?.kind==='file') chooseClip('demo');
    else demoMenu($('demo'),false);
  };
  $('clip').onclick=()=>demoMenu($('clip'),true);
  function skip(step) {
    const kinds=Object.keys(demoNames);
    if(audio.clips.has('file')) kinds.push('file');
    chooseClip(kinds[(kinds.indexOf(audio.src?.kind)+step+kinds.length)%kinds.length]);
  }
  $('prev').onclick=()=>skip(-1); $('next').onclick=()=>skip(1);
  $('stopMic').onclick=()=>chooseClip(lastFile || 'demo');
  $('mic').onclick=async()=>{
    if(pendingMic) return;
    stopAudition();
    if(audio.src?.live && audio.playing) { $('stopMic').click(); return; }
    pendingMic=true;
    $('floatingMic').disabled=$('mic').disabled=true;
    try { await audio.microphone(); }
    catch(e){ failure(e); }
    finally { pendingMic=false; $('floatingMic').disabled=$('mic').disabled=false; }
  };
  async function loadFile(file) {
    if(!file) return;
    $('import').disabled=true; closeMenu();
    toast('正在解码音频…',60000);
    try {
      await audio.importFile(file);
      if(audio.muted && audio.src?.kind==='file') toast('音频已载入，点击扬声器或按 M 开启声音');
      else $('toast').hidden=true;
    } catch(e){ failure(e); }
    finally { $('import').disabled=false; }
  }
  $('import').onclick=()=>$('files').click();
  $('files').onchange=e=>{loadFile(e.target.files[0]);e.target.value='';};
  document.addEventListener('dragover',e=>{e.preventDefault();$('drop').hidden=false;});
  document.addEventListener('dragleave',e=>{if(!e.relatedTarget) $('drop').hidden=true;});
  document.addEventListener('drop',e=>{e.preventDefault();$('drop').hidden=true;loadFile(e.dataTransfer.files[0]);});
  function seek(t) {
    if(!audio.src || audio.src.live) return;
    stopAudition();
    if(frozen) freeze();
    audio.seek(t); dirty=true;
  }
  $('seek').oninput=()=>seek(Number($('seek').value));
  $('seek').onpointermove=e=>{
    const rect=$('scrubber').getBoundingClientRect();
    const x=DSP.clamp((e.clientX-rect.left)/rect.width);
    const tip=$('seekPreview');
    tip.hidden=false;
    tip.textContent=timeText(x*audio.src.duration);
    tip.style.left=(100*x)+'%';
  };
  $('seek').onpointerleave=()=>{ $('seekPreview').hidden=true; };
  const timeText=t=>Math.floor(t/60).toString().padStart(2,'0')+':'+Math.floor(t%60).toString().padStart(2,'0');
  function timeline(position) {
    const {w,h,ctx}=Graphics.fit($('overview'));
    if(!w || !h) return;
    const src=audio.src;
    const n=Math.floor(w/3.5);
    const live=src.live;
    if(!preview || preview.length!==n || live) {
      preview=new Float32Array(n);
      const length=live?src.rate*3:src.l.length;
      const offset=live?src.end-length:0;
      let max=.0001;
      for(let i=0;i<n;i++){
        let p=0;
        const start=Math.floor(length*i/n),stop=Math.floor(length*(i+1)/n);
        const increment=Math.max(1,Math.floor((stop-start)/400));
        for(let j=start;j<stop;j+=increment){
          const v=DSP.sample(src,offset+j,1);
          p+=v*v;
        }
        preview[i]=Math.sqrt(p*increment/Math.max(1,stop-start));
        max=Math.max(max,preview[i]);
      }
      if (!live) for(let i=0;i<n;i++) preview[i]/=max;
    }
    const pct=live?1:position/src.duration;
    $('now').textContent=timeText(position);
    if(!live) $('seek').value=position;
    ctx.clearRect(0,0,w,h);
    for(let i=0;i<n;i++) {
      const level=live?DSP.clamp(preview[i]*6):preview[i];
      const size=Math.max(2,h*(live?level:level**1.5)*.9);
      ctx.fillStyle=(i/n<=pct?'#50ead0':'#465066');
      ctx.fillRect(i*w/n,h*.5-size*.5,2,size);
    }
    if(!live) {
      ctx.fillStyle='#cbfff5';ctx.fillRect(Math.floor(w*pct),0,2,h);
    }
  }
  function metrics(frame) {
    $('peak').textContent=frame.peak?frame.peak.toFixed(frame.peak>=10000?0:1):'—';
    $('rms').textContent=frame.rms < -110 ? '−∞' : frame.rms.toFixed(1);
    const c=$('meter').getContext('2d');
    const value=DSP.clamp(1+frame.rms/60);
    c.clearRect(0,0,196,24);
    for(let i=0;i<28;i++){
      c.fillStyle=i/28<value?(i<19?'#47efbf':i<24?'#f3d46b':'#ff6273'):'#303748';
      c.fillRect(7*i,0,5,24);
    }
  }

  const chart=$('chart'), touches=new Map();
  const mobile=new MobileControls({el:$,put,label,toast,expand:toggleScreen,
    change(step){
      const ids=Array.from($('modes').children,b=>b.dataset.mode).filter(id=>!instruments[id]);
      selectMode(ids[(ids.indexOf(mode)+step+ids.length)%ids.length]);
    }
  });
  let drag;
  const point=e=>{
    const box=chart.getBoundingClientRect();
    return { x:e.clientX-box.left, y:e.clientY-box.top };
  };
  function gesture() {
    const [a,b]=touches.values();
    if(!a) {drag=null;return;}
    drag={...a,...renderer.cam,turn:renderer.morph.turn,spread:renderer.morph.spread,
      distance:b?Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)):null};
  }
  chart.onpointerdown=e=>{
    chart.setPointerCapture(e.pointerId);
    touches.set(e.pointerId,point(e));
    mobile.start(e,point(e),spatial()||mode==='morph',touches.size);
    if(spatial() || mode==='morph') {gesture();pointer=null;dirty=true;}
    else {pointer=point(e);dirty=true;}
  };
  chart.onpointermove=e=>{
    const p=point(e);
    if(mobile.finger?.edge && e.pointerType==='touch')return;
    if(mode==='morph' && drag && touches.has(e.pointerId)) {
      touches.set(e.pointerId,p);
      const a=touches.values().next().value;
      renderer.morph.drag(drag.turn,drag.spread,a.x-drag.x,a.y-drag.y,Math.min(chart.clientWidth,chart.clientHeight));
    } else if(spatial() && drag && touches.has(e.pointerId)) {
      touches.set(e.pointerId,p);
      const [a,b]=touches.values();
      const cam=renderer.cam;
      if(b && drag.distance) cam.zoom=DSP.clamp(drag.zoom*Math.hypot(b.x-a.x,b.y-a.y)/drag.distance,.55,2.8);
      else {
        const angle=drag.yaw+(p.x-drag.x)*.005;
        cam.yaw=mode==='delay'?angle:DSP.clamp(angle,-1.18,1.18);
        cam.pitch=DSP.clamp(drag.pitch+(p.y-drag.y)*.004,mode==='delay'?-1.56:.1,mode==='delay'?1.56:1.35);
      }
    } else if(!spatial()) pointer=p;
    dirty=true;
  };
  chart.onpointerleave=()=>{pointer=null;dirty=true;};
  chart.onpointerup=chart.onpointercancel=e=>{
    touches.delete(e.pointerId);gesture();
    mobile.end(e,point(e));
  };
  chart.addEventListener('wheel',e=>{
    if(!spatial()) return;
    e.preventDefault();
    renderer.cam.zoom=DSP.clamp(renderer.cam.zoom*Math.exp(-e.deltaY*.001),.55,2.8);
    dirty=true;
  },{passive:false});
  $('resetCam').onclick=()=>{renderer.reset();dirty=true;};
  $('morphReset').onclick=()=>{renderer.morph.reset();dirty=true;};
  $('morphShuffle').onclick=()=>{renderer.morph.shuffle(true);dirty=true;};
  $('morphAuto').onclick=()=>{
    cfg.morphAuto=!cfg.morphAuto;
    renderer.morph.clock=0;
    setPressed($('morphAuto'),cfg.morphAuto);
  };
  function expand(value) {
    document.body.classList.toggle('expanded',value);
    mobile.wake();
    put($('fullscreen'),value?'Minimize':'Maximize');
    label($('fullscreen'),value?'退出全屏':'全屏');
    closeMenu();dirty=true;
  }
  async function toggleScreen() {
    if(document.body.classList.contains('expanded')) {
      expand(false);
      if(document.fullscreenElement) await document.exitFullscreen().catch(()=>{});
    } else {
      expand(true);
      try { await document.documentElement.requestFullscreen?.(); }
      catch { /* The in-page focus mode is available in embedded browsers. */ }
    }
  }
  document.addEventListener('fullscreenchange',()=>expand(!!document.fullscreenElement));
  $('fullscreen').onclick=toggleScreen;
  chart.ondblclick=()=>{if(!mobile.now||performance.now()-mobile.now>500)toggleScreen();};

  // Both audition buttons use the same paused window and the same event list.
  // A microphone is released before any audio is sent to the loudspeaker.
  function stopAudition() {
    auditionRequest++;
    if(!audition) return;
    const {node,button,restoreMute}=audition;
    audition=null;
    node.onended=null;node.stop();node.disconnect();
    renderer.playhead=null;
    setPressed(button,false);
    button.querySelector('i').innerHTML=icon('Play');
    if(restoreMute) {
      audio.muted=true;
      audio.gain.gain.setValueAtTime(0,audio.ctx.currentTime);
    }
    $('sound').hidden=!!audio.src?.live;
    audio.onstate();
  }
  function currentPair() {
    if(!audio.src || mode!=='atomic') return null;
    if(audio.playing) audio.toggle();
    const view=renderer.atomWindow(frozen?.time ?? audio.time());
    const pair=renderer.atomic.render(view);
    dirty=true;
    return {view,...pair};
  }
  async function hear(button,which) {
    const stopping=button===audition?.button;
    stopAudition();
    if(stopping) return;
    const request=auditionRequest;
    const pair=currentPair();
    if(!pair) return;
    if(which==='output' && !pair.view.events.length) {
      toast('这一段没有检测到原子，请播放有声音的片段后重试'); return;
    }
    await audio.unlock();
    if(request!==auditionRequest) return;
    const ctx=audio.ctx,buf=ctx.createBuffer(1,pair.view.length,pair.view.fs);
    buf.copyToChannel(pair[which],0);
    const node=ctx.createBufferSource();
    node.buffer=buf;node.connect(audio.gain);
    audition={button,node,restoreMute:audio.muted,started:ctx.currentTime};
    audio.muted=false;
    audio.gain.gain.cancelScheduledValues(ctx.currentTime);
    audio.gain.gain.setValueAtTime(audio.volume,ctx.currentTime);
    node.onended=()=>{if(audition?.node===node) stopAudition();};
    node.start();
    setPressed(button,true);
    button.querySelector('i').innerHTML=icon('Square');
    $('sound').hidden=false;
    audio.onstate();
  }
  $('hearRaw').onclick=()=>hear($('hearRaw'),'original').catch(failure);
  $('hearAtoms').onclick=()=>hear($('hearAtoms'),'output').catch(failure);
  // Run the instruments in their own documents. Audio is handed over only for the
  // explicit time-window action, never just by opening the module.
  const cubeBox=$('cubeBox');
  let moduleFrame=null,resumeClip=false,moduleHash='';
  function openModule(key,withWindow=false){
    if(cubeBox.open||pendingMic)return;
    closeMenu();stopAudition();
    resumeClip=audio.playing&&!audio.src?.live;
    if(audio.playing)audio.toggle();
    let clip=null;
    if(withWindow&&audio.src){
      const source=viewSource(),rate=source.rate,t=frozen?.time??audio.time();
      const end=Math.round(t*rate);
      const n=Math.min(Math.round(Math.min(6,cfg.atomSpan)*rate),
        source.live||source.kind==='file'?end:Infinity);
      if(n<rate*.18){
        toast('请先播放或录制至少 0.2 秒可用声音');
        if(resumeClip)audio.toggle();
        return;
      }
      clip={sonicPCM:Float32Array.from({length:n},(_,j)=>DSP.sample(source,end-n+j)),rate};
    }
    const iframe=document.createElement('iframe');
    moduleHash=location.hash==='#'+key?location.hash:'';
    moduleFrame=iframe;
    iframe.title=instruments[key]?'n³ SoundGram · '+instruments[key].name:'n³ Sonic Cube · 原子魔方';
    cubeBox.setAttribute('aria-label',iframe.title);
    iframe.allow='microphone; fullscreen';
    const embedded=$(key+'Document');
    if(embedded)iframe.srcdoc=JSON.parse(embedded.textContent);
    else iframe.src=instruments[key]?.file||'SonicCube.html';
    iframe.onload=()=>{
      if(iframe!==moduleFrame)return;
      iframe.focus();
      if(clip){
        const target=location.protocol==='file:'||location.origin==='null'?'*':location.origin;
        iframe.contentWindow.postMessage(clip,target,[clip.sonicPCM.buffer]);
        clip=null;
      }
    };
    cubeBox.replaceChildren(iframe);cubeBox.showModal();
  }
  $('launchCube').onclick=()=>openModule('cube');
  $('atomCube').onclick=()=>openModule('cube',true);
  window.addEventListener('message',e=>{
    if(moduleFrame&&e.source===moduleFrame.contentWindow&&e.data==='sonic-close')cubeBox.close();
  });
  cubeBox.onclose=()=>{
    if(cubeBox.open)return;
    moduleFrame=null;cubeBox.replaceChildren();
    if(moduleHash&&location.hash===moduleHash)history.replaceState(null,'',location.href.split('#')[0]);
    if(resumeClip&&!audio.playing&&!audio.src?.live)audio.toggle().catch(failure);
    dirty=true;
  };
  function download(blob,name) {
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);
    link.download=document.title+'-'+name;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  }
  $('atomExport').onclick=()=>menu($('atomExport'),[
    ['wav','重建音频 WAV','<i>'+icon('AudioLines')+'</i>'],
    ['csv','原子事件 CSV','<i>'+icon('LayoutGrid')+'</i>']
  ],null,format=>{
    stopAudition();
    const pair=currentPair();
    if(!pair) return;
    const name='ASM-'+cfg.atomRate+'aps-'+cfg.atomPeaks+'of32-'+pair.view.end;
    if(format==='wav') download(new Blob([AtomicSpeech.wav(pair.output,pair.view.fs)],{type:'audio/wav'}),name+'.wav');
    else download(new Blob([AtomicSpeech.csv(pair.view,pair.gain)],{type:'text/csv;charset=utf-8'}),name+'.csv');
  });
  $('capture').onclick=()=>{
    if(!audio.src) return;
    const out=document.createElement('canvas');
    out.width=chart.width;out.height=chart.height;
    const c=out.getContext('2d');
    c.drawImage(chart,0,0);
    const scale=chart.width/chart.clientWidth;
    c.scale(scale,scale);
    c.fillStyle='#eef4ff';c.font='bold 18px "Segoe UI",sans-serif';
    c.fillText(document.title+'   /   '+$('title').textContent,20,34);
    c.fillStyle='#aabbd0';c.font='12px "Segoe UI",sans-serif';
    c.fillText(mode==='ace'?'教学模拟 · 归一化强度 · '+cfg.maxima+'/22 · '+cfg.rate+' Hz':
      mode==='morph'?cfg.orbitLow+'–'+cfg.orbitHigh+' Hz  ·  FFT '+cfg.fft+'  ·  '+cfg.scale.toUpperCase():
      [timeText(frozen ? frozen.time%(viewSource().duration||Infinity) : audio.position()),viewSource().rate/1000+' kHz',...Array.from($('quick').children,r=>r.firstChild.textContent+' '+r.lastChild.selectedOptions[0].text)].join('   ·   '),20,55);
    out.toBlob(blob=>{
      if(!blob){toast('图像导出失败');return;}
      download(blob,mode+'-'+Date.now()+'.png');
    });
  };

  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')) return;
    if(menuButton) {
      const el=document.activeElement;
      const items=$('menu');
      if(e.key==='Escape'){const anchor=menuButton;closeMenu();anchor.focus();}
      if(e.key==='ArrowDown'){(el.nextElementSibling||items.firstElementChild).focus();e.preventDefault();}
      if(e.key==='ArrowUp'){(el.previousElementSibling||items.lastElementChild).focus();e.preventDefault();}
      if(e.key==='Tab') closeMenu();
      return;
    }
    if(e.key==='Escape'&&document.body.classList.contains('expanded')) {toggleScreen();return;}
    if(['SELECT','INPUT'].includes(e.target.tagName)) return;
    const k=e.key.toLowerCase();
    const mathMode=Object.keys(lab).find(key=>lab[key][0]===k.toUpperCase());
    const instrument=Object.keys(instruments).find(key=>instruments[key].key===k.toUpperCase());
    if(e.repeat && k!=='arrowleft' && k!=='arrowright') return;
    if(k>='0' && k<='9' && k.length===1) selectMode(modes[(Number(k)+9)%10][0]);
    else if(k==='a') selectMode('atomic');
    else if(k==='v') selectMode('morph');
    else if(instrument) openModule(instrument);
    else if(mathMode) selectMode(mathMode);
    else if(k==='arrowleft'||k==='arrowright') seek(audio.position()+(k==='arrowleft'?-5:5));
    else if(k==='m' && (!audio.src?.live || audition)) $('mute').click();
    else if(k===' ') $('play').click();
    else if(k==='r') $(mode==='morph'?'morphReset':'resetCam').click();
    else if(k==='f') freeze();
    else if(k==='s') $('capture').click();
    else if(k==='?') guide.open(document.activeElement);
    else return;
    e.preventDefault();
  });
  new ResizeObserver(()=>{dirty=true;}).observe(chart);
  window.addEventListener('resize',()=>{
    closeMenu();dirty=true;
    renderer.morph.slowFrames=0;
    if(innerWidth<=900) $('modes').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  });
  window.addEventListener('pagehide',()=>{stopAudition();if(audio.input) audio.toggle();});
  let lastDraw=-100, lastMeter=-100, lastTimeline=-100, lastMorph=0;
  function animate(now) {
    const morphing=mode==='morph' && cfg.morphAuto && !frozen && !drag && audio.playing && !document.hidden;
    if(morphing && lastMorph) renderer.morph.advance((now-lastMorph)/1000,cfg.morphPeriod);
    lastMorph=morphing?now:0;
    if (audio.src && !document.hidden && !cubeBox.open) {
      const t=audio.time();
      const frameBudget=mobile.media.matches?30:1000/45;
      if(dirty || renderer.lab.pending || ((audition || (!frozen && audio.playing)) && now-lastDraw>=frameBudget)) {
        if(!dirty && !renderer.lab.pending)mobile.measure(now-lastDraw);
        renderer.detail=mobile.level;
        if(!dirty && mode==='morph') renderer.morph.measureFrame(now-lastDraw);
        if(audition) renderer.playhead=DSP.clamp((audio.ctx.currentTime-audition.started)/cfg.atomSpan);
        const frame=renderer.draw(mode,frozen?.time ?? t,pointer);
        if(frame && (dirty||now-lastMeter>90)) {
          metrics(frame);lastMeter=now;
          if(mode==='atomic' && renderer.atomView) {
            $('frameRate').textContent=renderer.atomic.fps+' 帧/s  ·  σ '+cfg.atomSigma+' ms';
            $('eventRate').textContent='实际 '+Number((renderer.atomView.events.length/cfg.atomSpan).toFixed(1))+' 个/s';
          }
        }
        lastDraw=now;
      }
      if(dirty || (audio.playing && now-lastTimeline>40)) {
        timeline(audio.position());lastTimeline=now;
      }
      dirty=false;
    }
    requestAnimationFrame(animate);
  }
  function initialMode() {
    if(location.hash==='#cube'||Object.hasOwn(instruments,location.hash.slice(1))){
      if(!mode)selectMode(location.hash==='#cube'?'three':lastLab);
      if(cubeBox.open) {
        const next=location.hash.slice(1);
        cubeBox.addEventListener('close',()=>openModule(next),{once:true});
        cubeBox.close();
      } else openModule(location.hash.slice(1));
      return;
    }
    if(cubeBox.open)cubeBox.close();
    selectMode(location.hash==='#math'?lastLab:(modes.find(([key])=>location.hash==='#'+key)?.[0] || 'three'));
  }
  window.addEventListener('hashchange',initialMode);
  initialMode();setPalette(cfg.palette);
  audio.init(['pitch','delay','recurrence'].includes(mode)?experiments[mode]:null).then(()=>{
    if(cubeBox.open&&audio.playing&&!audio.src?.live){resumeClip=true;audio.toggle();}
  }).catch(failure);
  requestAnimationFrame(animate);
})();
