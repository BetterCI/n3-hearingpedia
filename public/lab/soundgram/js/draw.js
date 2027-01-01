/* Rendering is independent of the capture clock. All plots sample the same PCM. */
'use strict';
const Graphics = (() => {
  const { clamp, sample, db, fraction, frequency } = DSP;
  const palettes = {
    '极光': ['#20fcca','#13deff','#3480ff','#7854ff','#c54dff','#ff419a','#ff7044','#ffce62'],
    '冰川': ['#325bff','#2697ff','#00e8ff','#94fff1','#17e8d1','#4af7ab'],
    '落日': ['#7954ff','#e651ff','#fd3579','#ff6b39','#fcb539','#fff4ab'],
    '熔岩': ['#8b213f','#fa4745','#ff8146','#ffba61','#fff6d7'],
    '紫电': ['#5245ff','#9661ff','#cf87ff','#fd63da','#fcbbff'],
    '荧光': ['#159b8e','#35e3a3','#58ffc5','#bef856','#e9ff8b']
  };
  const tau = Math.PI * 2;
  const mono = 'Consolas, "Liberation Mono", monospace';
  const notes = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  const camera = { yaw:0.34, pitch:0.53, zoom:1 };
  const flowCamera = { yaw:0.6, pitch:0.27, zoom:1 };
  const delayCamera = { yaw:.35, pitch:.43, zoom:1 };
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function fit(c, cap = 2) {
    const ratio = Math.min(cap, window.devicePixelRatio || 1);
    const w = c.clientWidth, h = c.clientHeight;
    const cw = Math.round(ratio * w), ch = Math.round(ratio * h);
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const ctx = c.getContext('2d');
    ctx.setTransform(ratio,0,0,ratio,0,0);
    return { ctx,w,h,ratio };
  }
  function gradient(ctx, colors, x0,y0,x1,y1) {
    const g = ctx.createLinearGradient(x0,y0,x1,y1);
    colors.forEach((c,i) => g.addColorStop(i / (colors.length - 1),c));
    return g;
  }
  function colorsAt(colors, t) {
    const x = clamp(t) * (colors.length - 1);
    const n = Math.min(colors.length - 2,Math.floor(x));
    return [1,3,5].map(k => {
      const a = parseInt(colors[n].slice(k,k+2),16);
      const b = parseInt(colors[n+1].slice(k,k+2),16);
      return Math.round(a + (b - a) * (x - n));
    });
  }
  function random(seed = 7) {
    return () => ((seed = Math.imul(seed, 16807) >>> 0) / 4294967296);
  }
  function line(c, x1,y1,x2,y2) {
    c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke();
  }
  function label(c, str, x,y,align = 'center', color = '#95a3ba', size = 12) {
    c.fillStyle = color; c.font = size + 'px ' + mono; c.textAlign = align;
    c.textBaseline = 'middle'; c.fillText(str,x,y);
  }
  function glow(ctx, x,y, w,h, color) {
    ctx.save();
    ctx.translate(x,y); ctx.scale(w,h);
    const g = ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
    ctx.fillStyle = g; ctx.fillRect(-1,-1,2,2); ctx.restore();
  }
  function frequencyTicks(scale,max,small) {
    if (scale === 'linear') return Array.from({length: small?5:9},(_,i) => max * i / (small?4:8));
    const list = scale === 'log' ? [40,80,160,320,640,1250,2500,5000,10000] :
      scale === 'mel' ? [0,250,500,1000,2000,3000,4000,6000,8000,12000,16000] :
      [0,100,250,500,1000,2000,4000,8000,16000];
    return list.filter((f,i) => (!small || !(i%2)) && f < 0.8 * max).concat(max);
  }
  function hzName(f) { return f >= 1000 ? parseFloat((f/1000).toFixed(2))+'k' : Math.round(f)+''; }
  function timeName(t) { return Math.abs(t) < 1e-5 ? '0' : '−' + (Math.round(1000*Math.abs(t))/1000); }

  class Renderer {
    constructor(el, probe) {
      this.el = el; this.probe = probe;
      this.terrainCamera = {...camera}; this.flowCamera = {...flowCamera};
      this.fog = canvas(1,1);
      this.scene = canvas(1,1);
      this.heat = canvas(1,1);
      this.bloom = canvas(1,1);
      this.morph = new MorphOrbit.Scene();
      this.delayCamera={...delayCamera};
      this.lab=new LabViews(this,{palettes,colorsAt,label,line,glow,gradient,timeName,hzName});
    }
    get cam() { return this.isDelay?this.delayCamera:this.isFlow?this.flowCamera:this.terrainCamera; }
    reset() { Object.assign(this.cam,this.isDelay?delayCamera:this.isFlow?flowCamera:camera); }
    setSource(src, cfg) {
      this.src = src; this.cfg = cfg;
      this.stft = new DSP.STFT(src, cfg);
      this.morph.band = null;
      this.lab.clear();
      this.ace = new DSP.ACE(src, cfg.maxima, cfg.rate);
      this.atomic = null;
      this.atomView = null;
      this.playhead = null;
      this.atomSprites = null;
      this.heatKey = null;
      this.ramp = null;
      this.flowRamp = null;
      const cols = ['#070a16','#131741','#3332a4','#3865fc','#10d8ee','#95ffbb','#fff896','#fff9e6'];
      const colors = cfg.palette === '极光' ? cols : ['#070a16','#1a1c39',...palettes[cfg.palette],'#fff9ef'];
      this.scale = colors;
      this.lut = Array.from({length:256},(_,i) => colorsAt(colors,i/255));
      this.inferno = ['#060918','#14184c','#3a22a0','#8824c5','#d530a7','#ff5651','#ffbb37','#fff8a1','#fffaf2'];
      this.fireLut = Array.from({length:256},(_,i) => colorsAt(this.inferno,i/255));
    }
    draw(mode, time, pointer) {
      const limit=mode==='three'||mode==='flow'||mode==='morph'?1.65:2;
      const {ctx:c,w,h,ratio} = fit(this.el,this.detail===2?1:this.detail===1?1.33:limit);
      if (!w || !h || !this.src) return;
      const cfg = this.cfg;
      const small = w < 620;
      const end = Math.floor(time * this.src.rate);
      const latest = Math.floor(end / this.stft.hop);
      const frame = this.stft.get(latest);
      const left = small?40:60, right = w - (small? (mode==='spectrum'?30:21):38);
      const top = small?68:87, bottom = h - (small?36:48);
      const rect = { x:left, y:top, w:right-left, h:bottom-top };
      const state = { c,w,h,small,ratio,mode,time,end,latest,frame,rect,cfg,pointer };
      c.save();
      c.fillStyle = '#080b14'; c.fillRect(0,0,w,h);
      this.probe.hidden = true;
      this.lab.pending=false;
      switch (mode) {
        case 'three': this.terrain(state); break;
        case 'flow': this.flow(state); break;
        case 'two': case 'mel': case 'chroma': this.heatmap(state); break;
        case 'ace': this.electrodes(state); break;
        case 'atomic': this.atoms(state); break;
        case 'wave': this.wave(state); break;
        case 'spectrum': this.spectrum(state); break;
        case 'phase': this.phase(state); break;
        case 'orbit': this.orbit(state); break;
        case 'wavelet': case 'reassigned': case 'pitch': this.lab.map(state); break;
        case 'delay': this.lab.portrait(state); break;
        case 'recurrence': this.lab.recurrence(state); break;
        case 'morph':
          this.sky(c,w,h,palettes[cfg.palette],ratio);
          state.metrics=this.morph.draw(state,this.stft,palettes[cfg.palette]);
          break;
      }
      c.restore();
      return state.metrics || frame;
    }

    // Orthographic camera with independent rotation, elevation and zoom.
    projection(w, h, small) {
      const {yaw,pitch,zoom} = this.cam;
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      const up = Math.cos(pitch), depth = Math.sin(pitch);
      const length = 0.64;
      const width = Math.abs(cs) + length * Math.abs(sn);
      const height = depth * (Math.abs(sn) + length * Math.abs(cs)) + 0.56 * up;
      const sx = zoom * (w - (small ? 86 : 125)) / width;
      const sy = zoom * (h - (small ? 98 : 113)) / height;
      const cx = w * (small ? .5 : .51), cy = h * 0.5 + (small ? 4 : 5);
      return (f,t,a) => ({
        x: cx + sx * ((f-0.5)*cs + (t-0.5)*length*sn),
        y: cy - sy * (depth * ((t-0.5)*length*cs - (f-0.5)*sn) + (a-0.5)*0.56*up)
      });
    }
    sky(c,w,h,colors,ratio) {
      const key = [w,h,ratio,colors[0]].join();
      if (this.skyKey !== key) {
        this.skyKey = key;
        const sky = this.fog = canvas(Math.round(w*ratio),Math.round(h*ratio));
        const b = sky.getContext('2d');
        b.scale(ratio,ratio);
        b.fillStyle = '#060914'; b.fillRect(0,0,w,h);
        glow(b,w*.27,h*.46,w*.50,h*.61,colors[1]+'16');
        glow(b,w*.53,h*.51,w*.46,h*.58,colors[3]+'1f');
        glow(b,w*.78,h*.55,w*.46,h*.55,colors.at(-3)+'12');
        const rand = random(227);
        for(let i=0;i<w*h/1060;i++) {
          const x = rand()*w, y=rand()*h, s = rand()**3*1.5+.4;
          b.globalAlpha = (0.12+0.53*rand()) * Math.min(1, y/90);
          b.fillStyle = i%4 === 1 ? '#d1efff' : colors[Math.floor(x/w*colors.length)];
          b.fillRect(x,y,s,s);
        }
        b.globalAlpha = 1;
      }
      c.drawImage(this.fog,0,0,w,h);
    }
    ridge(frame, count) {
      if (frame.heights?.length === count) return frame.heights;
      const cfg = this.cfg;
      const power = DSP.spectrum(frame.power,this.stft.hz,cfg.scale,cfg.limit,count);
      // Two short, symmetric moving averages soften single-bin discontinuities.
      const temp = new Float32Array(count);
      const radius = cfg.smooth;
      const blur = (input,out,r) => {
        let total=0;
        for(let i=-r;i<count;i++){
          if(i+r<count) total += input[i+r];
          if(i>r) total -= input[i-r-1];
          if(i>=0) out[i] = total / (Math.min(count-1,i+r)-Math.max(0,i-r)+1);
        }
      };
      if (radius) {
        // Smooth linear amplitudes so nearby quiet bins do not erase pure tones.
        for (let i=0;i<count;i++) power[i]=10**(power[i]/20);
        blur(power,temp,radius);
        blur(temp,power,Math.ceil(radius*0.7));
        for (let i=0;i<count;i++) power[i]=db(power[i]*power[i]);
      }
      frame.heights = power.map(value => clamp(1 + value / cfg.range));
      return frame.heights;
    }
    terrain(state) {
      const { c,w,h,small,ratio,cfg,latest,time } = state;
      const colors = palettes[cfg.palette];
      this.sky(c,w,h,colors,ratio);
      const project = this.projection(w,h,small);
      const base = project(0,0,0), far = project(0,1,0), right = project(1,0,0);
      const points = this.detail===2?136:this.detail===1?176:small?190:310;
      const grid = (a,b) => line(c,a.x,a.y,b.x,b.y);
      c.lineWidth = 1;
      c.strokeStyle = '#617baf32';
      for(let i=0;i<=24;i++) grid(project(i/24,0,0),project(i/24,1,0));
      for(let i=0;i<=20;i++) grid(project(0,i/20,0),project(1,i/20,0));
      c.strokeStyle = '#6e89b45e';
      grid(base,right); grid(far,base);
      grid(right,project(1,1,0)); grid(far,project(1,1,0));
      const axisSide = this.cam.yaw > 0 ? 0 : 1;
      const pole = project(axisSide,0,0);
      grid(pole,project(axisSide,0,1));
      const sign = axisSide === 0 ? -1 : 1;
      const tickSize = small ? 10 : 12;
      for(let i=0;i<=4;i++) {
        const a = project(axisSide,0,i/4);
        c.strokeStyle = '#7192c481';
        line(c,a.x,a.y,a.x+sign*5,a.y);
        label(c,i===4?'0':('−'+cfg.range*(1-i/4)), a.x+sign*10,a.y,sign===-1?'right':'left','#99a9c3',tickSize);
      }
      const dbTop = project(axisSide,0,1);
      label(c,'dBFS',dbTop.x,dbTop.y-19,'center','#a0b2ce',tickSize);
      const z = this.scene;
      if (z.width !== this.el.width || z.height !== this.el.height) { z.width=this.el.width; z.height=this.el.height; }
      const ctx=z.getContext('2d');
      const width=z.width,height=z.height;
      if (!this.image || this.image.width!==width || this.image.height!==height) {
        this.image=ctx.createImageData(width,height);
        this.horizon=new Int32Array(width);
      }
      const px=this.image.data, horizon=this.horizon;
      px.fill(0);
      horizon.fill(height);
      const rows=this.detail===2?46:this.detail===1?62:small?74:112;
      const step=cfg.span/rows;
      const horizontal=right.x-base.x, rise=right.y-base.y;
      const vertical=base.y-project(0,0,1).y;
      const span=ratio*horizontal;
      const stepX=(points-1)/span;
      const rgb=this.ramp || (this.ramp=Array.from({length:1024},(_,i)=>colorsAt(colors,i/1023)));
      const mesh=cfg.mesh==='mesh';
      const spacing=small?48:108;
      const shift=(time/step)%1;
      const fade=1/(9*ratio);
      const side=[],lights=[];
      const edgeBin=axisSide?0:points-1;
      // Front-to-back height field. Each column stops at the previous ridge so
      // covered pixels need no fill or depth buffer, even on a software canvas.
      for (let r=0;r<=rows;r++) {
        const t=r===0?0:(r-1+shift)/rows;
        const start=project(0,t,0);
        const pos=(time-t*cfg.span)/this.stft.dt;
        const k=Math.min(latest,Math.floor(pos));
        const a=this.ridge(this.stft.get(k),points);
        const b=this.ridge(this.stft.get(Math.min(latest,k+1)),points);
        const mix=pos-k;
        const boundary=a[edgeBin]+mix*(b[edgeBin]-a[edgeBin]);
        side.push(project(1-axisSide,t,boundary));
        const front=r===0;
        const weight=front?1.6:1-.42*t;
        const edge=ratio*(front?2.1:1.18);
        const left=start.x*ratio;
        const maxX=Math.min(width-1,Math.floor(left+span));
        const minX=Math.max(0,Math.ceil(left));
        for(let x=minX;x<=maxX;x++){
          const u=(x-left)/span;
          const ix=(x-left)*stepX;
          const j=Math.min(points-2,ix|0);
          const v1=a[j]+(b[j]-a[j])*mix;
          const v2=a[j+1]+(b[j+1]-a[j+1])*mix;
          const v=v1+(ix-j)*(v2-v1);
          const bottom=ratio*(start.y+rise*u);
          const dy=(v2-v1)*stepX*vertical*ratio-rise/horizontal;
          const pen=edge*Math.min(2.3,Math.sqrt(1+dy*dy));
          const y=bottom-vertical*v*ratio-pen*.5;
          const first=Math.max(0,Math.floor(y));
          const previous=horizon[x];
          const last=Math.min(previous,Math.ceil(bottom));
          if(first>=last) continue;
          horizon[x]=first;
          const col=rgb[(1023*u)|0], red=col[0],green=col[1],blue=col[2];
          const light=weight*(.71+.43*v)*clamp(v*12,.08,1);
          const sparkle=((j*313+k*97)%139===0 && v>.24)?1:0;
          if(sparkle && ix-j<stepX && last-first>2) lights.push([x/ratio,y/ratio+1]);
          const gap=last-y;
          const stripe=mesh && previous<height;
          const tilt=spacing*(far.x-base.x)/(horizontal*rows*Math.max(1,gap));
          const bar=spacing*u;
          for(let py=first,idx=(first*width+x)*4;py<last;py++,idx+=width*4){
            const dist=py+.5-y;
            const line=clamp(Math.min(dist+.5,pen+.5-dist));
            const shade=1/(1+Math.max(0,dist-pen)*fade);
            const wire=stripe ? Math.max(0,1.05-Math.abs((bar+tilt*dist)%1-.5)*span/spacing) : 0;
            const intensity=light*(.056+.20*shade*shade+line*.83+wire*.23);
            const shine=((front?34:6+26*v)+sparkle*110)*line*clamp(v*12);
            px[idx]=4+red*intensity+shine;
            px[idx+1]=6+green*intensity+shine;
            px[idx+2]=15+blue*intensity+shine;
            px[idx+3]=previous<height?255:Math.min(255,102+240*shade+line*135);
          }
        }
      }
      ctx.putImageData(this.image,0,0);
      c.drawImage(z,0,0,w,h);
      c.save();
      c.strokeStyle=colors[axisSide?0:colors.length-1]+'a3';
      c.lineWidth=.87; c.beginPath();
      for (const pt of side) c.lineTo(pt.x,pt.y);
      c.stroke();
      c.globalCompositeOperation='lighter';
      c.fillStyle='#bddeff9c';
      for (const [x,y] of lights) {
        c.fillRect(x-.8,y-.8,1.6,1.6);
        c.fillRect(x-1.6,y-.25,3.2,.5);
      }
      c.restore();
      if (cfg.glow) {
        const b=this.bloom,bw=Math.ceil(w/5),bh=Math.ceil(h/5);
        if(b.width!==bw || b.height!==bh) {b.width=bw;b.height=bh;}
        const blur=b.getContext('2d');
        blur.clearRect(0,0,bw,bh);
        blur.drawImage(z,0,0,bw,bh);
        c.save(); c.globalCompositeOperation='lighter'; c.globalAlpha=cfg.glow;
        c.filter='blur('+Math.round(5*ratio)+'px)';
        c.drawImage(b,0,0,w,h); c.restore();
      }
      c.strokeStyle='#91aad78a';
      for (const f of frequencyTicks(cfg.scale,cfg.limit,small || horizontal<550)) {
        const x = fraction(f,cfg.scale,cfg.limit);
        const a = project(x,0,0);
        line(c,a.x,a.y+1,a.x,a.y+6);
        label(c,hzName(f),a.x,a.y+18,'center','#b0bfd6',tickSize);
      }
      label(c,'Hz',right.x+(small?18:26),right.y+17,'left','#b7c8de',tickSize);
      const steps = small?3:cfg.span<=6?cfg.span:4;
      for(let i=1;i<=steps;i++) {
        const a=project(1-axisSide,i/steps,0);
        const off = sign * -1;
        line(c,a.x+off*2,a.y,a.x+off*7,a.y);
        label(c,timeName(cfg.span*i/steps)+'s',a.x+off*(small?8:11),a.y,off===1?'left':'right','#a7b6d0',tickSize);
      }
    }

    // A moving upright spectral surface. Time runs left to right, frequency
    // rises upwards, and loud bins project towards the observer in depth.
    flow(state) {
      const {c,w,h,cfg,ratio,time,latest,small}=state;
      const {yaw,pitch,zoom}=this.flowCamera;
      const colors=cfg.palette==='极光' ?
        ['#060813','#20104c','#6318b9','#3242e0','#008fec','#09e7d0','#79fe70','#ffeb47','#ff964a','#fff6cd'] :
        ['#060813','#1f1841',...palettes[cfg.palette],'#fffadf'];
      const ramp=this.flowRamp || (this.flowRamp=Array.from({length:256},(_,i)=>colorsAt(colors,i/255)));
      const pxWidth=this.el.width,pxHeight=this.el.height;
      const n=Math.min(640,Math.max(200,Math.ceil(pxHeight*.9)));
      const span=cfg.span/this.stft.dt;
      const stride=Math.max(1,Math.ceil(span/Math.min(920,pxWidth)));
      const shift=(time/this.stft.dt-latest);
      // Anchor slices to the sample clock so peaks translate without changing shape.
      const slices=[],age=[];
      let k=latest;
      while(k>=latest-span-1){
        const frame=this.stft.get(k);
        if(frame.flow?.length!==n) {
          const raw=DSP.spectrum(frame.power,this.stft.hz,cfg.scale,cfg.limit,n);
          frame.flow=raw.map(db=>clamp(1+db/cfg.range));
        }
        slices.push(frame.flow);
        age.push((latest-k+shift)/span);
        k-=((k%stride+stride)%stride)||stride;
      }
      const target=this.scene;
      if(target.width!==pxWidth || target.height!==pxHeight) {
        target.width=pxWidth;target.height=pxHeight;
      }
      const ctx=target.getContext('2d');
      if(!this.image || this.image.width!==pxWidth || this.image.height!==pxHeight) {
        this.image=ctx.createImageData(pxWidth,pxHeight);
        this.horizon=new Int32Array(pxWidth);
      }
      const pixels=this.image.data, horizon=this.horizon;
      pixels.fill(0); horizon.fill(pxHeight);
      const available=pxWidth-(small?57:100)*ratio;
      const depth=Math.sin(yaw)*available*.29*zoom;
      const xSpan=(available-Math.abs(depth)/zoom)*zoom;
      const xBase=(pxWidth-xSpan+depth)*.5;
      const ySpan=(h-(small?116:(h<400?108:142)))*ratio*zoom*(1.06-.19*Math.sin(pitch));
      const lift=ySpan*.38*Math.sin(pitch);
      const mid=(h*.5+(small||h<400?13:19))*ratio;
      const farScale=.19*Math.abs(Math.sin(yaw));
      const backward=depth<0;
      const last=slices.length-1;
      const first=backward?last:0;
      const step=backward?-1:1;
      // A skyline per output column provides hidden-surface removal. Highlights
      // come from adjacent frequency gradients, not decorative waveform data.
      for(let j=0;j<n;j++){
        const row=(.5-j/(n-1))*ySpan;
        let xp=0, yp=0, vp=0, tp=0;
        for(let m=0;m<=last;m++){
          const i=first+m*step;
          const t=age[i], band=slices[i];
          const raw=band[j];
          const v=j===0||j===n-1 ? raw : raw*.6+(band[j-1]+band[j+1])*.2;
          const z=v*v*(.38+.62*v);
          const x=xBase+xSpan*t-depth*z;
          const y=mid+row*(1-farScale*t)-lift*z;
          if(m && (backward ? x<xp : x>xp)){
            const minimum=Math.max(0,Math.ceil(backward?x:xp));
            const maximum=Math.min(pxWidth,Math.ceil(backward?xp:x));
            const inv=1/(x-xp);
            for(let ix=minimum;ix<maximum;ix++) {
              const f=(ix-xp)*inv;
              const value=vp+(v-vp)*f;
              const py=yp+(y-yp)*f;
              const top=Math.max(0,py|0);
              const bottom=Math.min(horizon[ix],Math.ceil(py+Math.max(1,ySpan/n)+lift*value*value));
              if(top>=bottom) continue;
              horizon[ix]=top;
              if(value<.035) continue;
              const at=tp+(t-tp)*f;
              const strength=clamp((value-.09)*1.55);
              const brightness=clamp((1.015-at)*4.4)*(1.01-.49*at)*(.08+.94*strength*strength);
              const col=ramp[Math.floor(239*value)];
              const height=bottom-top;
              const accent=clamp((height-1)*.18)*value;
              const diffuse=brightness*(.71+.35/height);
              const r=col[0]*diffuse,g=col[1]*diffuse,b=col[2]*diffuse;
              for(let iy=top,idx=(top*pxWidth+ix)*4;iy<bottom;iy++,idx+=4*pxWidth){
                const d=(iy-top);
                const shade=1/(1+d/(3.5*ratio));
                const shine=accent*105*shade*brightness;
                pixels[idx]=r*shade+shine;
                pixels[idx+1]=g*shade+shine;
                pixels[idx+2]=b*shade+shine;
                pixels[idx+3]=255*clamp(value*5);
              }
            }
          }
          xp=x;yp=y;vp=v;tp=t;
        }
      }
      ctx.putImageData(this.image,0,0);
      c.fillStyle='#070912';c.fillRect(0,0,w,h);
      glow(c,w*.52,h*.5,w*.6,h*.52,colors[2]+'0c');
      c.save(); c.globalCompositeOperation='lighter';
      c.drawImage(target,0,0,w,h);
      if(cfg.glow){
        const bloom=this.bloom,bw=Math.ceil(w/5),bh=Math.ceil(h/5);
        if(bloom.width!==bw || bloom.height!==bh){bloom.width=bw;bloom.height=bh;}
        const blur=bloom.getContext('2d');
        blur.clearRect(0,0,bw,bh);blur.drawImage(target,0,0,bw,bh);
        c.globalAlpha=cfg.glow*.53;
        c.filter='blur('+Math.round(6*ratio)+'px)';
        c.drawImage(bloom,0,0,w,h);
      }
      c.restore();
      const tick=small?10:11;
      const edge=w-(small?10:23);
      if(zoom<=1.05){
        const ticks=frequencyTicks(cfg.scale,cfg.limit,small||h<420);
        for(const f of ticks){
          const y=(mid+(.5-fraction(f,cfg.scale,cfg.limit))*ySpan*(1-farScale))/ratio;
          label(c,hzName(f),edge,y,'right','#8090ac',tick);
        }
        label(c,'Hz',edge,(mid-ySpan*(1-farScale)*.5)/ratio-18,'right','#8090ac',tick);
      }
      const x1=Math.max(small?178:262,w*.49),x2=w-(small?22:40);
      const y=h-(small||h<400?17:29);
      if(x2-x1>80) {
        c.strokeStyle='#778ab433';c.lineWidth=1;
        line(c,x1+24,y,x2-49,y);
        label(c,'0s',x1,y,'left','#9baec5',tick);
        label(c,timeName(cfg.span)+'s',x2,y,'right','#8497b0',tick);
        c.strokeStyle='#7fc9d4a0';
        line(c,x2-55,y-3,x2-49,y);line(c,x2-55,y+3,x2-49,y);
      }
    }

    grid(state, labels, ytitle, timeSpan, unit = 's', xLabels = null) {
      const {c,rect:r,small}=state;
      const {x,y,w,h}=r;
      const size=small?10:12;
      c.save();
      c.lineWidth=1; c.strokeStyle='#92a8ca24';
      for(const [frac, text] of labels) {
        const py = y + frac*h;
        line(c,x,py,x+w,py);
        label(c,text,x-9,py,'right','#a6b3c9',size);
      }
      if(ytitle) label(c,ytitle,x-6,y-19,'right','#b2bfd2',size);
      let xs = xLabels;
      if (!xs) {
        const n = small ? 4 : timeSpan===6 ? 6 : 8;
        xs=Array.from({length:n+1},(_,i)=>[i/n,timeName(timeSpan*(1-i/n))]);
      }
      for (const [frac,text] of xs) {
        const px=x+w*frac;
        line(c,px,y,px,y+h);
        label(c,text,px,y+h+17,'center','#a6b3c9',size);
      }
      label(c,unit,x+w+(unit==='Hz'? (small?11:19):8), y+h+17, 'left','#a6b3c9',size);
      c.restore();
    }
    probeAt(state, fn) {
      const {pointer,rect:r,c,w,h}=state;
      if(!pointer) return;
      const {x,y}=pointer, u=(x-r.x)/r.w, v=(y-r.y)/r.h;
      if(u<0 || u>1 || v<0 || v>1) return;
      c.save(); c.strokeStyle='#a9f3ffd9'; c.setLineDash([3,4]); c.lineWidth=1;
      line(c,x,r.y,x,r.y+r.h); line(c,r.x,y,r.x+r.w,y);
      c.restore();
      const tip=this.probe;
      tip.textContent=fn(u,v);
      tip.hidden=false;
      const left = x + tip.offsetWidth + 20 < w ? x+13 : x-tip.offsetWidth-12;
      tip.style.left=Math.max(0,left)+'px';
      tip.style.top=clamp(y-10,6,h-tip.offsetHeight-4)+'px';
    }
    heatmap(state) {
      const {c,rect:r,mode,cfg,latest,small}=state;
      const chroma = mode === 'chroma', mel = mode === 'mel';
      const warm = mode==='two' && cfg.palette==='极光';
      const lut = warm ? this.fireLut : this.lut;
      const n = chroma ? 12 : mel ? 96 : Math.min(800, Math.round(r.h*1.5));
      const scale = mel?'mel':cfg.scale;
      const cols = Math.ceil(cfg.span/this.stft.dt)+1;
      const key=[n,cols,mode].join(':');
      const heat=this.heat;
      if (this.heatKey!==key) {
        this.heatKey=key;
        heat.width=cols; heat.height=n;
        this.heatEnd=null;
      }
      const g=heat.getContext('2d');
      const dataFor = k => {
        const f = this.stft.get(k);
        if(f.heat?.key===key) return f.heat.values;
        const values = chroma ? DSP.chroma(f.power,this.stft.hz) :
          mel ? DSP.mel(f.power,this.stft.hz,cfg.limit,n) :
          DSP.spectrum(f.power,this.stft.hz,scale,cfg.limit,n);
        f.heat={key,values};
        return values;
      };
      const count = this.heatEnd===null || latest<this.heatEnd ? cols : Math.min(cols,latest-this.heatEnd);
      if(count) {
        if (count<cols) g.drawImage(heat,-count,0);
        const im = g.createImageData(count,n);
        for(let i=0;i<count;i++) {
          const values = dataFor(latest-count+1+i);
          for(let j=0;j<n;j++) {
            const idx=4*((n-j-1)*count+i);
            const t=clamp(1+values[j]/cfg.range);
            const color=lut[Math.round(t*255)];
            im.data[idx]=color[0]; im.data[idx+1]=color[1]; im.data[idx+2]=color[2]; im.data[idx+3]=255;
          }
        }
        g.putImageData(im,cols-count,0); this.heatEnd=latest;
      }
      r.w-=small?21:38;
      c.imageSmoothingEnabled=!chroma;
      c.drawImage(heat,r.x,r.y,r.w,r.h);
      if(chroma) {
        c.fillStyle='#060913';
        for(let i=1;i<12;i++) c.fillRect(r.x,r.y+r.h*i/12-1,r.w,2);
      }
      const ticks=chroma ? notes.map((text,i)=>[1-(i+.5)/12,text]) :
        frequencyTicks(scale,cfg.limit,small||r.h<355).map(f=>[1-fraction(f,scale,cfg.limit),hzName(f)]);
      this.grid(state,ticks,chroma?'':'Hz',cfg.span);
      const legendX=r.x+r.w+(small?8:15);
      c.fillStyle=gradient(c,warm?this.inferno:this.scale,0,r.y+r.h,0,r.y);
      c.fillRect(legendX,r.y,small?5:8,r.h);
      label(c,chroma?'dB':'dBFS',legendX+7,r.y-16,'center','#91a5be',small?10:11);
      for(let i=0;i<=4;i++) label(c,''+Math.round(-i*cfg.range/4),legendX+(small?8:13),r.y+r.h*i/4,'left','#a8b8d1',small?10:11);
      this.probeAt(state,(u,v)=>{
        const b=clamp(Math.floor((1-v)*n),0,n-1);
        const value=dataFor(latest-Math.round((1-u)*(cols-1)))[b];
        const f=chroma ? notes[b] : Math.round(frequency(mel?(b+1)/(n+1):b/(n-1),scale,cfg.limit))+' Hz';
        return f+'   '+(value < -140 ? '−∞':value.toFixed(1))+(chroma?' dB':' dBFS')+'\n'+timeName((1-u)*cfg.span)+' s';
      });
    }
    atomWindow(time) {
      if(!this.atomic) this.atomic=new AtomicSpeech.Model(this.src,this.cfg);
      return this.atomic.window(time);
    }
    atoms(state) {
      const {c,w,h,small,rect:r,time,cfg,pointer}=state;
      const view=this.atomView=this.atomWindow(time);
      const {events,start,length,sigma}=view;
      const centers=AtomicSpeech.centers, colors=palettes[cfg.palette];
      // Axes represent the 32 centre frequencies, not FFT bin indices.
      r.x=small?42:65;
      r.w=w-r.x-(small?22:54);
      r.y=small?62:(h<340?66:88); r.h=h-r.y-(small||h<340?32:47);
      const dx=r.w/cfg.atomSpan,dy=r.h/32;
      const row=b=>r.y+(31.5-b)*dy;
      const size=small?10:11;
      const compact=r.h<275;
      c.save();
      c.strokeStyle='#8f9ed11b'; c.lineWidth=1;
      for(let i=0;i<32;i++){
        const y=row(i);
        if(i%4===0 || i===31) {
          c.fillStyle='#161d2b66';c.fillRect(r.x,y-dy/2,r.w,dy);
        }
        line(c,r.x,y,r.x+r.w,y);
        if(i%(compact?8:4)===0 || i===31){
          label(c,Math.round(centers[i])+'',r.x-9,y,'right','#a7b6cf',size);
          if(!small) label(c,'B'+(i+1),r.x+r.w+10,y,'left','#8695b0',size);
        }
      }
      label(c,'Hz',r.x-9,r.y-12,'right','#8b9bb3',size);
      const count=small?4:8;
      for(let k=0;k<=count;k++){
        const x=r.x+k*r.w/count;
        c.strokeStyle='#8fa8d429'; line(c,x,r.y,x,r.y+r.h);
        label(c,timeName(cfg.atomSpan*(1-k/count)),x,r.y+r.h+15,'center','#91a1b8',size);
      }
      label(c,'s',r.x+r.w+9,r.y+r.h+15,'left','#99a9bf',size);
      // Cached soft Gaussian spots. The core shows each event even at long
      // time spans, where a literal width would be smaller than one pixel.
      if(!this.atomSprites) {
        this.atomSprites=centers.map((_,i)=>{
          const dot=canvas(84,60),g=dot.getContext('2d');
          const rgb=colorsAt(colors,i/31);
          const color='rgb('+rgb.join(',')+')';
          const alpha=a=>'rgba('+rgb.join(',')+','+a+')';
          const grad=g.createRadialGradient(42,30,0,42,30,30);
          grad.addColorStop(0,'#ffffff');grad.addColorStop(.1,'#ffffff');
          grad.addColorStop(.24,color);grad.addColorStop(.42,alpha(.66));
          grad.addColorStop(.7,alpha(.17));grad.addColorStop(1,alpha(0));
          g.translate(42,30);g.scale(1.4,1);g.translate(-42,-30);
          g.fillStyle=grad;g.fillRect(0,0,84,60);
          return dot;
        });
      }
      const rx=clamp(sigma*dx*4,small?4:6,42);
      const ry=clamp(dy*.89,4,21);
      let nearest=null,best=Infinity;
      c.save();
      c.beginPath();c.rect(r.x,r.y,r.w,r.h);c.clip();
      c.globalCompositeOperation='lighter';
      for(const ev of events){
        const x=r.x+(ev.center-start)/length*r.w,y=row(ev.band);
        const value=clamp(1+20*Math.log10(ev.amp)/80);
        const radius=ry*(.66+.49*value);
        c.globalAlpha=.21+.79*value;
        c.drawImage(this.atomSprites[ev.band],x-rx,y-radius,2*rx,2*radius);
        if(pointer){
          const dist=((x-pointer.x)/Math.max(rx*.65,10))**2+((y-pointer.y)/Math.max(dy*.7,7))**2;
          if(dist<best){nearest={ev,x,y};best=dist;}
        }
      }
      c.restore();
      if(this.playhead!==null){
        const x=r.x+r.w*this.playhead;
        c.strokeStyle='#edfffc';c.lineWidth=1.4;
        c.shadowBlur=8;c.shadowColor='#52f0d3';
        line(c,x,r.y,x,r.y+r.h);
        c.shadowBlur=0;
      }
      c.restore();
      this.probeAt(state,(u,v)=>{
        if(!nearest || best>2.8) {
          const band=clamp(31-Math.floor(32*v),0,31);
          return 'B'+(band+1)+'   '+Math.round(centers[band])+' Hz\n'+timeName((1-u)*cfg.atomSpan)+' s';
        }
        const {ev,x,y}=nearest;
        c.save();c.strokeStyle='#e5fff7';c.lineWidth=1;
        c.beginPath();c.ellipse(x,y,Math.max(6,rx*.7),Math.max(5,ry*.68),0,0,tau);c.stroke();c.restore();
        return 'B'+(ev.band+1)+'   '+ev.fc.toFixed(1)+' Hz\n'+
          ((ev.center-view.end)*1000/view.fs).toFixed(1)+' ms   '+(20*Math.log10(ev.amp)).toFixed(1)+' dB\nσ = '+cfg.atomSigma+' ms';
      });
    }
    electrodes(state) {
      const {c,cfg,end,small,rect:r}=state;
      if(state.h<360) { r.y=68; r.h=state.h-r.y-31; }
      const h=r.h/22;
      // The array stays in stimulation order E1..E22. Only the display is reversed.
      const rowTop=i=>r.y+(21-i)*h;
      r.w-=small?14:36;
      const { rate, maxima, pulseSpan } = cfg;
      const now=end/this.src.rate*rate;
      const cycles=pulseSpan*rate/1000;
      const stride=r.w/cycles;
      const width=clamp(stride*.44, .8, 3.5);
      const colors = palettes[cfg.palette];
      const rows=[];
      for(let i=0;i<22;i++){
        const y=rowTop(i);
        c.fillStyle=i%2?'#101521':'#0b101d';
        c.fillRect(r.x,y,r.w,h-1);
        const band=DSP.bands[21-i], center=(band.low+band.high)/2;
        if(h>=12 || (h<8 ? i%3===0 : i===0 || (i>=3 && i%2===1))) {
          label(c,'E'+(i+1),r.x-9,y+h*.5,'right','#aab7cd',small?10:12);
          if(!small) label(c,hzName(Math.round(center)),r.x+r.w+10,y+h*.5,'left','#808da4',11);
        }
        rows.push(colorsAt(colors,1-i/21));
      }
      if(!small) label(c,'Hz',r.x+r.w+12,r.y-14,'left','#93a4bb',11);
      const step = pulseSpan<=100 ? 5 : pulseSpan<1000?4:5;
      for(let i=0;i<=step;i++) {
        const x=r.x+r.w*i/step;
        c.strokeStyle='#9fb0cf26'; line(c,x,r.y,x,r.y+r.h);
        label(c,timeName(pulseSpan*(1-i/step)),x,r.y+r.h+16,'center','#a4b3cc',small?10:12);
      }
      label(c,'ms',r.x+r.w+12,r.y+r.h+16,'left');
      // Render at native pulse density. For dense displays, retain the highest pulse per pixel.
      const columns=Math.ceil(r.w);
      const pixels = new Float32Array(22*columns);
      for(let k=Math.floor(now-cycles);k<=Math.floor(now);k++){
        const frame=this.ace.get(k);
        let index=0;
        for(let i=0;i<22;i++) {
          const val=frame.levels[i];
          if(!val) continue;
          const x=Math.floor(r.w-(now-k-index++/maxima)*stride);
          if(x<0 || x>=columns) continue;
          const slot=i*columns+x;
          if(val>pixels[slot]) pixels[slot]=val;
        }
      }
      for(let i=0;i<22;i++){
        const [rr,gg,bb]=rows[i];
        c.fillStyle='rgb('+rr+','+gg+','+bb+')';
        for(let j=0;j<columns;j++){
          const value=pixels[i*columns+j];
          if(!value) continue;
          const size=clamp(value*1.05,.09,.92)*(h-1);
          const x=r.x+j,y=rowTop(i)+h-1-size;
          c.globalAlpha = .5+.5*value;
          c.fillRect(x,y,width,size);
          c.globalAlpha = .09;
          c.fillRect(x-width,y-1,width*3,size+1);
        }
      }
      c.globalAlpha=1;
      this.probeAt(state,(u,v)=>{
        const el=21-clamp(Math.floor(v*22),0,21);
        const b=DSP.bands[21-el];
        const col=clamp(Math.floor(u*r.w),0,columns-1);
        const cycle = (now-(1-u)*cycles);
        const value=pixels[el*columns+col] || (stride>1 ? this.ace.get(Math.floor(cycle)).levels[el] : 0);
        return 'E'+(el+1)+'  '+Math.round(b.low)+'–'+Math.round(b.high)+' Hz\n'+timeName((1-u)*pulseSpan)+' ms   '+value.toFixed(3);
      });
    }

    wave(state) {
      const {c,cfg,end,rect:r,small}=state;
      const span = cfg.waveSpan;
      const length = Math.round(span*this.src.rate/1000);
      const stereo = cfg.channels==='stereo';
      const tracks = stereo ? [1,2] : [0];
      const colors = palettes[cfg.palette];
      const dy = r.h/tracks.length;
      const bound=1/cfg.waveGain;
      const ticks=stereo ? [[0,bound],[.25,'L 0'],[.5,'±'+bound],[.75,'R 0'],[1,-bound]] :
        [[0,bound],[.25,bound/2],[.5,'0'],[.75,-bound/2],[1,-bound]];
      this.grid(state,ticks,'',span,'ms');
      tracks.forEach((track,i)=>{
        const cy=r.y+dy*(i+.5);
        const paint=gradient(c,stereo ? colors.slice(i*3,i*3+4):colors,r.x,0,r.x+r.w,0);
        c.strokeStyle=paint; c.lineWidth=1.35;
        const n=Math.min(Math.round(r.w*1.7),length);
        const y=value=>cy-clamp(value*cfg.waveGain,-1,1)*dy*.49;
        c.beginPath();
        for(let j=0;j<n;j++){
          const start=Math.floor(j*length/n),stop=Math.floor((j+1)*length/n);
          let min=2,max=-2;
          for(let m=start;m<stop;m++) {
            const v=sample(this.src,end-length+m,track);
            min=Math.min(v,min); max=Math.max(v,max);
          }
          const x=r.x+j*r.w/(n-1);
          c.lineTo(x,y(min));
          if(max>min) c.lineTo(x,y(max));
        }
        c.shadowColor=colors[i?4:1]; c.shadowBlur=small?5:10;
        c.stroke(); c.shadowBlur=0;
      });
      this.probeAt(state,(u,v)=>{
        const index=end-length+Math.round((length-1)*u);
        const which=stereo?(v>.5?2:1):0;
        return timeName((1-u)*span)+' ms   '+(which===1?'L ':which===2?'R ':'')+sample(this.src,index,which).toFixed(4);
      });
    }

    spectrum(state) {
      const {c,cfg,small,rect:r,frame}=state;
      const n = Math.floor(r.w / (cfg.bars==='bars'? (small?5:7):1.25));
      const colors=palettes[cfg.palette];
      const values=DSP.spectrum(frame.power,this.stft.hz,cfg.scale,cfg.limit,n);
      const ticks=frequencyTicks(cfg.scale,cfg.limit,small).map(f=>[fraction(f,cfg.scale,cfg.limit),hzName(f)]);
      this.grid(state,[0,.25,.5,.75,1].map(t=>[t,''+(-cfg.range*t)]),'dBFS',0,'Hz',ticks);
      const paint=gradient(c,colors,r.x,0,r.x+r.w,0);
      c.fillStyle=c.strokeStyle=paint;
      const y=db=>r.y+r.h*clamp(-db/cfg.range);
      if(cfg.bars==='bars'){
        for(let i=0;i<n;i++){
          const x=r.x+i*r.w/n, top=y(values[i]);
          c.fillRect(x,top+4,r.w/n-1.5,Math.max(0,r.y+r.h-top-4));
          if(top<r.y+r.h-2) c.fillRect(x,top,r.w/n-1.5,1.8);
        }
        const fade=c.createLinearGradient(0,r.y,0,r.y+r.h);
        fade.addColorStop(.48,'#080b1400'); fade.addColorStop(1,'#080b14ab');
        c.fillStyle=fade; c.fillRect(r.x,r.y,r.w,r.h);
      } else {
        c.beginPath();
        values.forEach((v,i)=>c.lineTo(r.x+i*r.w/(n-1),y(v)));
        c.lineWidth=1.8; c.shadowColor=colors[2]; c.shadowBlur=7;
        c.stroke(); c.shadowBlur=0;
        c.lineTo(r.x+r.w,r.y+r.h); c.lineTo(r.x,r.y+r.h); c.closePath();
        c.globalAlpha=.18; c.fill(); c.globalAlpha=1;
      }
      this.probeAt(state,u=>{
        const f=frequency(u,cfg.scale,cfg.limit);
        const val=db(DSP.interpolate(frame.power,f/this.stft.hz));
        return Math.round(f)+' Hz   '+(val<-140?'−∞':val.toFixed(1))+' dBFS';
      });
    }
    orbit(state) {
      const {c,w,h,cfg,frame,latest,time,ratio,pointer,small}=state;
      const colors=palettes[cfg.palette];
      this.sky(c,w,h,colors,ratio);
      const cx=w/2,cy=h*.53, R=Math.min(h*.45,w*.44);
      const power=clamp(1+frame.rms/60);
      const radius=R*(.37+.08*power);
      const count=220, steps=440, layers=this.detail===2?15:this.detail===1?22:small?27:44;
      const rand=random(827);
      const snapshot=this.ridge(frame,count);
      const outer = i=>clamp(1-Math.abs(i%steps-steps/2)/(steps/2));
      const ring=gradient(c,colors,cx-R*.64,cy+R*.18,cx+R*.64,cy-R*.18);
      const x=new Float32Array(steps), y=new Float32Array(steps);
      const base = new Float32Array(steps);
      for(let j=0;j<steps;j++){
        const angle=tau*(j/steps-.5);
        x[j]=Math.cos(angle); y[j]=Math.sin(angle);
        base[j]=R*power*(.038*Math.sin(5*angle-time*1.5)+.025*Math.cos(7*angle+time));
      }
      c.save();
      c.globalCompositeOperation='lighter';
      glow(c,cx-.52*R,cy+.15*R,R*.79,R*.77,colors[1]+'33');
      glow(c,cx+.53*R,cy-.13*R,R*.75,R*.76,colors.at(-2)+'2e');
      // Successive STFT frames curve around the same frequency axis.
      // The upper and lower half circles each run from bass to treble.
      c.strokeStyle=ring;
      for(let i=layers-1;i>=0;i--){
        const q=i/layers;
        const data=i===0?snapshot:this.ridge(this.stft.get(latest-Math.round(q*cfg.trail/this.stft.dt)),count);
        c.globalAlpha=i===0 ? .98 : (.09+.23*(1-q)**2)*power;
        c.lineWidth=i===0?1.45:.87;
        c.beginPath();
        for(let j=0;j<steps;j++){
          const u=outer(j),index=Math.round(u*(count-1));
          const angle=tau*j/steps;
          const shape=Math.sin(4*angle+q*4-time*.7)*.067+Math.sin(8*angle-q*6+time)*.047;
          const v=data[index];
          const dist=radius+base[j]+R*(v*(.27+.15*q)+q*(.18+shape*power)-.055);
          const twist=q*.17*power;
          c.lineTo(cx+dist*(x[j]+twist*y[j]),cy+dist*(y[j]-twist*x[j]));
        }
        c.closePath(); c.stroke();
      }
      c.fillStyle=ring;
      c.lineWidth=.8;
      c.beginPath();
      for(let j=0;j<steps;j++){
        const v=snapshot[Math.round(outer(j)*(count-1))];
        const dist=radius+base[j]+R*(v*.27-.055);
        c.moveTo(cx+dist*x[j],cy+dist*y[j]);
        c.lineTo(cx+(dist+v*R*.18)*x[j],cy+(dist+v*R*.18)*y[j]);
      }
      c.globalAlpha=.42; c.stroke();
      // Dust travels outwards as a function of audio time and magnitude.
      for(let j=0;j<(this.detail===2?760:small||this.detail?1300:3800);j++){
        const index=Math.floor(rand()*steps),v=snapshot[Math.round(outer(index)*(count-1))];
        const q=(rand()+time*(.1+.11*rand()))%1;
        const dist=radius+base[index]+R*(v*.27+.08*rand()-.085+q*q*(1.7+rand()));
        const size=(.4+rand()**4*2)*Math.min(1,R/150);
        c.globalAlpha=clamp((.28+1.24*v)*(1-q)*power);
        c.fillRect(cx+dist*x[index],cy+dist*y[index],size,size);
      }
      c.restore();
      // Inner filaments respond to the current spectrum.
      c.save(); c.lineWidth=1; c.strokeStyle=ring;
      c.globalCompositeOperation='lighter';
      for(let n=0;n<16;n++){
        c.globalAlpha=.16+power*.10; c.beginPath();
        for(let i=0;i<steps;i++){
          const v=snapshot[Math.round(outer(i)*(count-1))];
          const a=tau*i/steps;
          const dist=radius+base[i]+R*(.093*v+power*.037*Math.sin(6*a+n*.26+time*1.7)-.071+n*.0024);
          c.lineTo(cx+x[i]*dist,cy+y[i]*dist);
        }
        c.closePath(); c.stroke();
      }
      c.restore();
      if(pointer) {
        const dx=pointer.x-cx,dy=pointer.y-cy;
        const u=1-Math.abs(Math.atan2(dy,dx))/Math.PI;
        if(Math.hypot(dx,dy)<1.1*R){
          const freq=frequency(u,cfg.scale,cfg.limit);
          const value=db(DSP.interpolate(frame.power,freq/this.stft.hz));
          c.strokeStyle='#ecffff5c';
          line(c,cx,cy,pointer.x,pointer.y);
          label(c,Math.round(freq)+' Hz',cx,cy-11,'center','#d5fff9',small?13:18);
          label(c,value.toFixed(1)+' dBFS',cx,cy+12,'center','#a1bbca',small?10:13);
        }
      }
    }
    phase(state) {
      const {c,w,h,rect:r,end,cfg,small}=state;
      const colors=palettes[cfg.palette];
      const cx=w*.5,cy=h*.5+8;
      const rad=Math.min(r.w,r.h)*.46;
      glow(c,cx,cy,rad*1.55,rad*1.3,colors[2]+'16');
      c.lineWidth=1; c.strokeStyle='#6b87bb44';
      for(let i=1;i<=4;i++){
        c.beginPath(); c.arc(cx,cy,rad*i/4,0,tau); c.stroke();
      }
      for(let i=0;i<8;i++){
        const a=tau*i/8;
        line(c,cx,cy,cx+Math.cos(a)*rad,cy+Math.sin(a)*rad);
      }
      const d=rad*.79;
      label(c,'L',cx-d,cy-d); label(c,'R',cx+d,cy-d);
      label(c,'M',cx,cy-rad-14); label(c,'−M',cx,cy+rad+14);
      label(c,'−S',cx-rad-17,cy); label(c,'S',cx+rad+17,cy);
      const length=Math.round(cfg.phaseSpan*this.src.rate/1000);
      const amp=rad*cfg.phaseGain/2;
      let xy=0,xx=0,yy=0;
      c.save(); c.beginPath(); c.arc(cx,cy,rad,0,tau); c.clip();
      c.globalCompositeOperation='lighter'; c.lineWidth=1;
      for(let j=0;j<60;j++) {
        c.globalAlpha=.035+.37*(j/60)**2;
        c.strokeStyle=colors[Math.floor(j*colors.length/60)];
        c.beginPath();
        for(let i=Math.floor(length*j/60);i<length*(j+1)/60;i++) {
          const l=sample(this.src,end-length+i,1), v=sample(this.src,end-length+i,2);
          xx+=l*l; yy+=v*v; xy+=l*v;
          c.lineTo(cx+(v-l)*amp,cy-(l+v)*amp);
        }
        c.stroke();
      }
      c.restore();
      const corr=xx*yy>1e-14?(xy/Math.sqrt(xx*yy)).toFixed(2):'—';
      label(c,'L/R   '+corr,w-26,h-20,'right','#c0cedd',small?11:13);
      state.rect={x:cx-rad,y:cy-rad,w:rad*2,h:rad*2};
      this.probeAt(state,(x,y)=>'M  '+((1-2*y)/cfg.phaseGain).toFixed(3)+'\nS  '+((2*x-1)/cfg.phaseGain).toFixed(3));
    }
  }

  function thumbnail(canvas,mode) {
    const c=canvas.getContext('2d'), w=150,h=96;
    canvas.width=w; canvas.height=h;
    const rand = random(190);
    const colors=palettes['极光'];
    const paint=gradient(c,colors,0,0,w,0);
    const gauss=(x,a,r)=>Math.exp(-((x-a)**2)/(r*r));
    c.fillStyle='#070b14'; c.fillRect(0,0,w,h);
    if(mode==='cosmos'){
      const light=c.createLinearGradient(20,20,130,75);
      for(const [i,color] of ['#30f6d9','#0baeff','#6872fc','#bf55ff','#ff577c'].entries())light.addColorStop(i/4,color);
      c.strokeStyle=light;c.globalCompositeOperation='lighter';
      for(let i=0;i<36;i++){
        const a=tau*i/36;
        c.globalAlpha=.7;c.lineWidth=1.7;c.beginPath();
        for(let j=0;j<=72;j++){
          const t=j*tau/72,r=25/(1-.56*Math.sin(t));
          c.lineTo(75+r*Math.cos(t-a),48+r*(.73*Math.sin(t-a)+.48*Math.cos(t)));
        }
        c.stroke();
      }
    } else if(mode==='knots'){
      c.strokeStyle=paint;c.lineCap='round';
      for(const width of [17,10,4]){
        c.globalAlpha=width===17?.22:width===10?.93:.63;
        c.lineWidth=width;c.beginPath();
        for(let i=0;i<=240;i++){
          const a=i*tau/240,r=42*(.6+.4*Math.cos(a*3));
          c.lineTo(75+r*Math.sin(2*a)*1.21,52-r*Math.cos(2*a));
        }
        c.stroke();if(width===10)c.strokeStyle='#e4fbff';
      }
    } else if(mode==='delay'){
      c.strokeStyle=paint;c.lineWidth=1.55;
      c.globalCompositeOperation='lighter';
      for(let k=0;k<9;k++){
        c.globalAlpha=.55;
        c.beginPath();
        for(let i=0;i<280;i++){
          const a=i/279*tau;
          c.lineTo(75+50*Math.sin(2*a+.096*k)+10*Math.cos(a),48+33*Math.cos(3*a)+k-4);
        }
        c.stroke();
      }
    } else if(mode==='recurrence'){
      c.fillStyle=paint;
      for(let i=0;i<32;i++) for(let j=0;j<32;j++){
        const a=Math.sin(i*.65)+.25*Math.sin(i*2.1),b=Math.sin(j*.65)+.25*Math.sin(j*2.1);
        c.globalAlpha=clamp(1-Math.abs(a-b));
        c.fillRect(27+i*3,93-j*3,2.8,2.8);
      }
    } else if(mode==='wavelet'||mode==='reassigned'||mode==='pitch'){
      const colors=['#1acfff','#5960ff','#ef49cc','#ffc96a'];
      for(let x=0;x<w;x++){
        const y=63+Math.sin(x*.056)*14+7*Math.sin(x*.018);
        for(let j=0;j<5;j++){
          const py=mode==='pitch'?y+j*9:mode==='wavelet'?y-12*j:y-j*j*3.5;
          if(mode==='wavelet')glow(c,x,py,6,7,colors[(j+1)%4]+'97');
          else {
            c.fillStyle=mode==='pitch'&&!j?'#ebffff':colors[j%4];
            c.globalAlpha=mode==='pitch'&&j ? .36 : .97;
            c.fillRect(x,py,1.5,mode==='pitch'?3.5:1.8);
          }
        }
        if(mode==='reassigned' && x%29===4){c.fillStyle='#44f9df';c.fillRect(x,5,1.4,85);}
      }
    } else if (mode==='three'){
      glow(c,75,48,78,50,'#5d64ff55');
      for(let j=0;j<20;j++){
        c.beginPath();
        for(let i=0;i<=120;i++){
          const x=26-j+i*.97;
          const v=gauss(i,22+9*Math.sin(j*.28),13)+gauss(i,69-1.2*j,9)*1.4+gauss(i,89+6*Math.cos(j*.42),16)*.6;
          const y=48+j*1.8-v*(24+Math.sin(i*.12+j*.24)*9)-Math.sin(i*.13+j*.3)*4;
          c.lineTo(x,y);
        }
        c.lineWidth=2; c.strokeStyle=paint; c.stroke();
        c.lineTo(125,96); c.lineTo(0,96); c.fillStyle='#090c1875'; c.fill();
      }
    } else if(mode==='flow'){
      const scale=['#26165a','#7017af','#3553e8','#0cddd1','#baff46','#ffad3b'];
      for(let j=0;j<93;j++){
        const x=46+j;
        for(let k=4;k<92;k++){
          const y=k+Math.sin(j*.062)*4;
          const a=.74*gauss(k,58,4)+.56*gauss(k,75,3)+.47*gauss(y,42,6)+.38*gauss(y,27,3);
          const strength=(a+rand()*.25)*(.84+.16*Math.cos(j*.16));
          c.globalAlpha=clamp(strength*1.8*(1-j/127));
          c.fillStyle='rgb('+colorsAt(scale,strength).join(',')+')';
          c.fillRect(x-43*strength*strength,y-j*.08,6,1.6);
        }
      }
    } else if(mode==='two'||mode==='mel'){
      const cols=mode==='two'?['#0a1130','#26339e','#8528db','#ef3f90','#ffbb36','#fffda5']:['#091232','#2424ab','#1064dc','#08d8d6','#b9ff9a'];
      for(let x=0;x<150;x+=2){
        const f=rand()*.23+Math.sin(x*.17)*.13;
        for(let y=0;y<96;y+=2){
          const v=y/100*.4+rand()*.16+f+Math.sin(y*.45+Math.sin(x*.13)*.8)*.16+Math.sin(2.8*y/96-1.1)*.16;
          c.fillStyle='rgb('+colorsAt(cols,v).join(',')+')'; c.fillRect(x,y,2,2);
        }
      }
    } else if(mode==='atomic'){
      c.globalCompositeOperation='lighter';
      for(let i=0;i<18;i++){
        for(let k=0;k<4;k++){
          const y=49+Math.sin(i*.55+k)*26+(rand()-.5)*23;
          const x=i*8+7;
          const color=colors[clamp(Math.floor((95-y)/12),0,7)];
          glow(c,x,y,7,5,color+'dd');
          c.fillStyle='#c6e6ff';c.fillRect(x-1,y-.7,2,1.4);
        }
      }
    } else if(mode==='ace'){
      for(let j=0;j<12;j++){
        c.fillStyle=['#37caff','#627dff','#ac77ff','#b772ff','#fc75fb','#ec5fbf'][Math.floor(j/2)];
        for(let x=4;x<146;x+=5){
          c.globalAlpha = .35+rand()*.65;
          if(Math.sin(x*.08+j*.8)>.15 || rand()>.8) c.fillRect(x,j*7+6,3,5);
        }
      }
    } else if(mode==='wave'){
      const wave=gradient(c,['#21bffd','#58ffe2','#00cfb6'],0,0,w,0);
      c.strokeStyle=wave; c.lineWidth=2;
      c.shadowColor='#11f8cc'; c.shadowBlur=5;
      for(let x=1;x<150;x+=2){
        const v=1+(gauss(x,35,16)+gauss(x,79,13)*1.2+gauss(x,116,13)*.75)*(5+rand()*29);
        line(c,x,h/2-v,x,h/2+v);
      }
    } else if(mode==='spectrum'){
      c.fillStyle=gradient(c,['#37ffe0','#04bdee','#4057ff','#bc79ff'],0,0,w,0);
      for(let x=6;x<148;x+=6){
        const v=4+(gauss(x,42,20)+gauss(x,89,14)*.8+gauss(x,115,20)*.6)*(29+rand()*45);
        c.fillRect(x,85-v,4,v);
      }
    } else if(mode==='chroma'){
      const cols=['#02d4c7','#0cbdec','#4d64ff','#ad62ff','#ff4396','#ff784a','#ffd24c'];
      for(let i=0;i<12;i++){
        for(let x=0;x<w;){
          const size=6+Math.floor(rand()*19);
          c.globalAlpha=.1+rand()**3*.9;
          c.fillStyle=cols[Math.floor(i/1.85)];
          c.fillRect(x,8+i*7,size-1,6);
          x+=size;
        }
      }
    } else if(mode==='morph'){
      glow(c,w/2,h/2,67,53,'#5923e666');
      c.strokeStyle=gradient(c,colors,28,48,122,48);
      c.globalCompositeOperation='lighter';
      for(let i=0;i<18;i++){
        c.globalAlpha=.4;
        c.beginPath();
        for(let j=0;j<160;j++){
          const a=tau*j/160;
          const d=19+i*.91+8*Math.sin(5*a-.20*i)+3*Math.sin(3*a+.14*i)+rand()*1.5;
          c.lineTo(w/2+1.22*d*Math.cos(a),h/2+d*Math.sin(a));
        }
        c.closePath(); c.stroke();
      }
    } else if(mode==='orbit'){
      c.strokeStyle=paint;c.fillStyle=paint;c.lineWidth=1;
      for(let i=0;i<14;i++){
        c.beginPath();
        for(let j=0;j<180;j++){
          const a=j*tau/180, d=18+i+Math.sin(a*5+i*.32)*4+rand()*4;
          c.lineTo(w/2+d*Math.cos(a),h/2+d*Math.sin(a));
          const radius=d+rand()**3*21;
          c.fillRect(w/2+radius*Math.cos(a),h/2+radius*Math.sin(a),1,1);
        }
        c.closePath();c.stroke();
      }
    } else {
      c.strokeStyle='#2a3449'; c.lineWidth=2;
      c.beginPath(); c.arc(w/2,h/2,40,0,tau); c.stroke();
      line(c,0,h/2,w,h/2); line(c,w/2,0,w/2,h);
      c.strokeStyle=gradient(c,['#0c9efe','#5bfaff','#88ffc9'],32,0,119,0);
      c.globalAlpha=.78; c.lineWidth=1.4; c.shadowColor='#01dac0'; c.shadowBlur=4;
      c.beginPath();
      for(let i=0;i<600;i++){
        const a=i/20;
        c.lineTo(w/2+Math.sin(a*3)*19+Math.cos(a)*22,h/2+Math.cos(2.02*a)*24-Math.sin(a*1.5)*12);
      }
      c.stroke();
    }
  }
  function artwork(el,kind) {
    const c=el.getContext('2d'), s=el.width;
    const rand=random(13);
    const cols=kind==='demo'?['#080f32','#6733d5','#ff579c','#331573','#090b2e']:['#121532','#0c52bc','#42dfdf','#2c31a6','#0d122f'];
    c.fillStyle=gradient(c,cols,0,0,25,s);
    c.fillRect(0,0,s,s);
    for(let i=0;i<176;i++){
      c.fillStyle='#fff7'; c.fillRect(rand()*s,rand()*s*.6,rand()*2,1.6);
    }
    glow(c,85,60,49,42,'#ffa8f6cc');
    c.fillStyle=gradient(c,['#fff0cd','#ff88b7','#ff2c9d'],0,28,0,91);
    c.beginPath(); c.arc(85,59,29,0,tau); c.fill();
    for(let j=0;j<24;j++){
      c.beginPath();
      for(let x=0;x<=s;x++){
        const y=78+j*2.6+Math.sin(x*.033+j*.23)*11+Math.sin(x*.076+j*.48)*6-22*Math.exp(-(((x-32-j)/27)**2));
        c.lineTo(x,y);
      }
      c.strokeStyle=gradient(c,['#60efff','#8944ff','#ff5fe5'],0,0,s,0); c.lineWidth=2;
      c.stroke(); c.lineTo(s,s); c.lineTo(0,s); c.fillStyle='#0c1246'; c.fill();
    }
  }
  return {Renderer, palettes, thumbnail, artwork, fit, gradient};
})();
