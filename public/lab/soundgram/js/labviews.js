/* The five mathematical views share audio, palette, capture and pointer controls. */
'use strict';
class LabViews {
  constructor(renderer,style) {
    this.renderer=renderer;
    this.style=style;
    this.heat=document.createElement('canvas');
    this.matrix=document.createElement('canvas');
    this.clear();
  }
  clear(){
    this.model=null;this.kind=null;
    this.pending=false;
    this.lastMatrix=null;
  }
  initMap(mode,cfg) {
    const type={wavelet:LabDSP.Wavelet,reassigned:LabDSP.Reassigned,pitch:LabDSP.Pitch}[mode];
    const model=this.model=new type(this.renderer.src,cfg);
    const cols=this.cols=1+Math.round(cfg.labSpan*this.renderer.src.rate/model.hop);
    this.kind=mode;
    this.table=new Array(cols);
    this.heat.width=cols;this.heat.height=model.rows;
    this.latest=null;
    this.scale=cfg.palette!=='极光'?this.renderer.scale:mode==='wavelet'?
      ['#050817','#0a0e2c','#151444','#302075','#6924b3','#c340ad','#ff7050','#ffcb71','#fff8dd']:
      mode==='pitch'?['#080c19','#14204a','#352d8b','#5741bd','#1887ce','#36d5de','#90fbd6']:
      ['#060a14','#102053','#344ada','#3990ff','#1dd5ec','#66fac8','#ffda7e','#fffff8'];
    this.lut=Array.from({length:256},(_,i)=>this.style.colorsAt(this.scale,i/255));
  }
  at(k){return this.table[(k%this.cols+this.cols)%this.cols];}
  fill(begin,finish,latest,cfg){
    if(begin>finish)return;
    const g=this.heat.getContext('2d'),rows=this.model.rows;
    const count=finish-begin+1;
    const image=g.createImageData(count,rows);
    for(let k=begin;k<=finish;k++){
      const row=this.model.get(k);
      this.table[(k%this.cols+this.cols)%this.cols]=row;
      for(let j=0;j<rows;j++){
        const z=row.data[j];
        const t=this.kind==='pitch'?z**1.45:1+z/cfg.range;
        const rgb=this.lut[Math.round(255*DSP.clamp(t))];
        const p=4*((rows-j-1)*count+k-begin);
        image.data[p]=rgb[0];image.data[p+1]=rgb[1];image.data[p+2]=rgb[2];image.data[p+3]=255;
      }
    }
    g.putImageData(image,this.cols-1+begin-latest,0);
  }
  update(latest,cfg){
    const g=this.heat.getContext('2d'),cols=this.cols;
    const target=latest-cols+1;
    const delta=this.latest===null?cols:latest-this.latest;
    if(delta<0 || delta>=cols){
      g.clearRect(0,0,cols,this.heat.height);
      this.first=latest+1;
    }else if(delta){
      g.drawImage(this.heat,-delta,0);
      this.fill(this.latest+1,latest,latest,cfg);
      this.first=Math.max(this.first,target);
    }
    // Backfill on a budget so a new six-second analysis doesn't block input.
    const until=performance.now()+7;
    while(this.first>target){
      const next=Math.max(target,this.first-16);
      this.fill(next,this.first-1,latest,cfg);
      this.first=next;
      if(performance.now()>=until)break;
    }
    this.latest=latest;
    this.pending=this.first>target;
  }
  map(state){
    const {c,cfg,end,rect:r,mode,small,w,frame}=state;
    const {label,hzName,gradient,timeName}=this.style;
    if(mode!==this.kind)this.initMap(mode,cfg);
    const model=this.model, pitch=mode==='pitch';
    const latest=Math.floor((end-model.latency)/model.hop);
    const span=(this.cols-1)*model.hop/this.renderer.src.rate;
    this.update(latest,cfg);
    r.w-=small?25:44;
    c.imageSmoothingEnabled=true;
    c.drawImage(this.heat,r.x,r.y,r.w,r.h);
    const frequencies=pitch?[31,50,75,100,150,200,300,400,600,800,1200,1600,2000]:
      mode==='wavelet'?[62.5,125,250,500,1000,2000,4000,8000,16000]:
      cfg.scale==='linear'?Array.from({length:9},(_,i)=>model.hi*i/8):
      [0,40,100,250,500,1000,2000,4000,8000,16000];
    const ticks=[];
    let last=-Infinity;
    for(const f of frequencies){
      if(f<model.lo || f>model.hi)continue;
      const v=model.pos(f);
      if((v-last)*r.h<(small?28:25) && f!==model.hi)continue;
      if((v-last)*r.h<17)ticks.pop();
      ticks.push([1-v,f===62.5?'62.5':hzName(f)]);last=v;
    }
    const divisions=small?4:cfg.labSpan===3 || cfg.labSpan===6?6:8;
    const axis=Array.from({length:divisions+1},(_,i)=>[i/divisions,timeName(cfg.labSpan*(1-i/divisions))]);
    this.renderer.grid(state,ticks,'Hz',span,'s',axis);
    const lx=r.x+r.w+(small?8:14);
    c.fillStyle=gradient(c,this.scale,0,r.y+r.h,0,r.y);
    c.fillRect(lx,r.y,small?5:8,r.h);
    const unit=pitch?'匹配度':mode==='wavelet'?'dBFS':'dB';
    label(c,unit,lx+6,r.y-14,'center','#a5b3cd',small?10:11);
    for(let j=0;j<=4;j++){
      const text=pitch?Math.round((1-j/4)**(1/1.45)*100)+'%':String(Math.round(-j*cfg.range/4));
      label(c,text,lx+(small?8:13),r.y+r.h*j/4,'left','#90a4bf',small?9:11);
    }
    if(this.pending)label(c,'计算历史帧…',r.x+10,r.y+18,'left','#acf7e6',11);
    if(pitch){
      const newest=this.at(latest);
      state.metrics={peak:newest.pitch,rms:frame.rms};
      const note=hz=>{
        const p=Math.round(69+12*Math.log2(hz/440));
        return ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][p%12]+(Math.floor(p/12)-1);
      };
      c.save();
      c.beginPath();c.rect(r.x,r.y,r.w,r.h);c.clip();
      c.strokeStyle='#f0fffb';c.lineWidth=small?1.7:2.2;c.lineJoin=c.lineCap='round';
      c.shadowColor='#55ffcd';c.shadowBlur=5;
      c.beginPath();
      let prev=0;
      for(let k=this.first;k<=latest;k++){
        const v=this.at(k).pitch;
        if(v>0){
          const x=r.x+r.w*(1-(latest-k)/(this.cols-1)),y=r.y+r.h*(1-model.pos(v));
          if(!prev || Math.abs(Math.log2(v/prev))>.28)c.moveTo(x-.7,y);
          c.lineTo(x,y);
        }
        prev=v;
      }
      c.stroke();c.restore();
      const status=newest.pitch ? note(newest.pitch)+'   '+newest.pitch.toFixed(1)+' Hz   '+Math.round(100*newest.clarity)+'%' : 'F0  —';
      label(c,status,w>790?w/2:r.x+18,w>790?37:r.y-15,w>790?'center':'left','#6df5d8',w>790?15:11);
    }
    this.renderer.probeAt(state,(u,v)=>{
      const k=latest-Math.round((1-u)*(this.cols-1));
      if(k<this.first)return '计算中…';
      const row=this.at(k);
      const j=Math.round((1-v)*(model.rows-1)),z=row.data[j];
      const f=model.freq(j/(model.rows-1));
      const when=timeName((latest-k)*model.hop/this.renderer.src.rate)+' s';
      if(pitch)return Math.round(f)+' Hz  '+(z*100).toFixed(1)+'%\nF0 '+(row.pitch?row.pitch.toFixed(1)+' Hz':'—')+'  '+when;
      return Math.round(f)+' Hz   '+(z<-140?'−∞':z.toFixed(1))+' '+unit+'\n'+when;
    });
  }
  portrait(state){
    const {w,h,c,small,cfg,end,ratio}=state;
    const {palettes,label,colorsAt,glow,line}=this.style;
    const colors=palettes[cfg.palette];
    const {src,cam}=this.renderer;
    this.renderer.sky(c,w,h,colors,ratio);
    const {values:v,n,max}=LabDSP.embedding(src,end,cfg.delaySpan,cfg.lag,3,0,cfg.average);
    const cx=w/2,cy=h*.505+6,R=Math.min(w*.4,h*.38)*cam.zoom;
    const ca=Math.cos(cam.yaw),sa=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
    const project=(x,y,z)=>[cx+R*(ca*x-sa*z),cy-R*(cp*y-sp*(sa*x+ca*z))];
    const basis=[[1,0,0],[0,1,0],[0,0,1]];
    const names=['x(t)','x(t−τ)','x(t−2τ)'];
    const axisColors=[colors[0],colors[2],colors.at(-2)];
    glow(c,cx-R*.22,cy+R*.08,R*1.45,R*1.27,colors[1]+'17');
    c.save();c.lineWidth=1;
    c.strokeStyle='#799bd023';
    for(let j=-5;j<=5;j++){
      const s=j/6;
      line(c,...project(-.83,-.66,s),...project(.83,-.66,s));
      line(c,...project(s,-.66,-.83),...project(s,-.66,.83));
    }
    for(let i=0;i<3;i++){
      const a=basis[i];
      const p=project(...a);
      const q=project(-a[0],-a[1],-a[2]);
      c.setLineDash([4,6]);c.strokeStyle=axisColors[i]+'63';
      line(c,...q,...p);c.setLineDash([]);
      c.fillStyle=axisColors[i];c.beginPath();c.arc(...p,2.4,0,2*Math.PI);c.fill();
      label(c,names[i],p[0],p[1]-13,'center',axisColors[i],small?10:12);
    }
    c.restore();
    let radius=0;
    for(let j=0;j<n*3;j+=3)radius=Math.max(radius,v[j]**2+v[j+1]**2+v[j+2]**2);
    const scale=.98/Math.max(.002,Math.sqrt(radius));
    const xs=new Float32Array(n),ys=new Float32Array(n);
    for(let i=0;i<n;i++){
      const j=i*3,x=v[j]*scale,y=v[j+1]*scale,z=v[j+2]*scale;
      xs[i]=cx+R*(ca*x-sa*z);
      ys[i]=cy-R*(cp*y-sp*(sa*x+ca*z));
    }
    c.save();
    c.globalCompositeOperation='lighter';c.lineJoin=c.lineCap='round';
    const chunks=100,weight=Math.min(1,Math.sqrt(2400/n));
    for(let i=0;i<chunks;i++){
      const u=i/(chunks-1);
      const first=Math.floor(i*(n-1)/chunks),last=Math.floor((i+1)*(n-1)/chunks);
      c.strokeStyle='rgb('+colorsAt(colors,u).join(',')+')';
      c.beginPath();
      for(let j=first;j<=last;j++)c.lineTo(xs[j],ys[j]);
      c.globalAlpha=(.024+.09*u*u)*weight;c.lineWidth=small?3:5;c.stroke();
      c.globalAlpha=(.09+.72*u**1.7)*weight;c.lineWidth=small?.85:1.15;c.stroke();
    }
    c.restore();
    if(max>1e-5){
      glow(c,xs[n-1],ys[n-1],15,15,colors.at(-1)+'bb');
      c.fillStyle='#ffffff';c.beginPath();c.arc(xs[n-1],ys[n-1],2.6,0,2*Math.PI);c.fill();
    }
    const len=small?80:142,x=w-len-(small?16:29),y=h-(small?24:34);
    c.fillStyle=this.style.gradient(c,colors,x,0,x+len,0);
    c.fillRect(x,y,len,3);
    label(c,'−'+cfg.delaySpan+' ms',x,y-11,'left','#a4b2c7',small?10:11);
    label(c,'0',x+len,y-11,'right','#c2d3e2',11);
  }
  recurrence(state){
    const {c,w,h,cfg,end,rect:r,small}=state;
    const {label,line,timeName,palettes,colorsAt,gradient}=this.style;
    const {src}=this.renderer;
    const colors=palettes[cfg.palette];
    const n=383;
    const lag=cfg.lag,span=cfg.rpSpan;
    const begin=end-Math.round((span+lag*(cfg.dim-1))*src.rate/1000);
    const waiting=begin<0 && (src.live||!src.wrap||src.kind==='file');
    if(this.lastMatrix?.end!==end){
      const points=LabDSP.embedding(src,end,span,lag,cfg.dim,n);
      const result=LabDSP.recurrence(points,cfg.eps);
      this.lastMatrix={...result,end,dt:points.dt,valid:result.valid&&!waiting};
      if(this.matrix.width!==n)this.matrix.width=this.matrix.height=n;
      const g=this.matrix.getContext('2d'),im=g.createImageData(n,n);
      const bins=Array.from({length:256},(_,i)=>colorsAt(['#080c19','#192957',colors[2],colors[1],colors[0],colors.at(-1),'#fffdc1'],i/255));
      for(let i=0;i<n*n;i++){
        const d=result.dist[i];
        const shade=d<=cfg.eps ? .47+.53*(1-d/cfg.eps) : .34*Math.exp(-2.2*(d-cfg.eps));
        const color=bins[cfg.rpStyle==='binary'?(d<=cfg.eps?169:0):Math.round(255*shade)];
        const ix=(i%n+(n-1-Math.floor(i/n))*n)*4;
        im.data[ix]=color[0];im.data[ix+1]=color[1];im.data[ix+2]=color[2];im.data[ix+3]=255;
      }
      g.putImageData(im,0,0);
    }
    const row=this.lastMatrix;
    const stacked=small||h>w*.95;
    const top=small?69:(h<360?62:82),bottom=small?31:41;
    const panel=stacked?0:Math.min(275,w*.31);
    const gap=stacked?0:Math.min(72,w*.057);
    const size=Math.floor(Math.min(h-top-bottom-(stacked?43:0),w-(small?74:102)-gap-panel));
    const x=Math.round((w-size-panel-gap)/2)+12,y=Math.round(top+(h-top-bottom-(stacked?43:0)-size)*.5);
    r.x=x;r.y=y;r.w=r.h=size;
    c.fillStyle='#090f1e';c.fillRect(x,y,size,size);
    if(row.valid){
      c.imageSmoothingEnabled=cfg.rpStyle!=='binary';
      c.drawImage(this.matrix,x,y,size,size);
    }else label(c,waiting?'正在采集时间窗…':'信号变化不足',x+size/2,y+size/2,'center','#97a6c3',12);
    const ticks=Array.from({length:5},(_,i)=>[i/4,timeName(span*i/4)]);
    this.renderer.grid(state,ticks,'ms',span,'ms',ticks.map(([t])=>[t,timeName(span*(1-t))]));
    const px=x+size+gap,py=y+4;
    const val=p=>!row.valid||p===null?'—':(p*100).toFixed(1)+'%';
    if(stacked){
      const ty=y+size+47;
      label(c,'RR '+val(row.rr),w/2-15,ty,'right','#5fefd1',13);
      label(c,'DET '+val(row.det),w/2+15,ty,'left','#b0b9ff',13);
    }else{
      const short=size<285;
      label(c,'递归率  RR',px,py+9,'left','#a5b7ce',short?11:12);
      label(c,'确定性  DET',px+panel*.54,py+9,'left','#a5b7ce',short?11:12);
      label(c,val(row.rr),px,py+(short?33:44),'left',colors[0],short?19:25);
      label(c,val(row.det),px+panel*.54,py+(short?33:44),'left','#d2c4ff',short?19:25);
      c.strokeStyle='#39445b';c.lineWidth=1;
      line(c,px,py+size*.31,px+panel,py+size*.31);
      label(c,'各时差的递归率',px,py+size*.39,'left','#b1bed1',short?11:13);
      const y0=py+size*.73,rh=size*.25;
      for(let j=0;j<=2;j++){
        c.strokeStyle='#90add826';
        line(c,px,y0-rh*j/2,px+panel,y0-rh*j/2);
      }
      if(row.valid){
        const stop=(n-1)/2;
        c.beginPath();
        for(let j=1;j<=stop;j++)c.lineTo(px+(j-1)*panel/(stop-1),y0-row.profile[j]*rh);
        c.strokeStyle=gradient(c,colors,px,y0,px+panel,y0);c.lineWidth=1.35;c.stroke();
        c.lineTo(px+panel,y0);c.lineTo(px,y0);c.closePath();
        c.fillStyle=gradient(c,[colors[1]+'5a',colors[2]+'05'],px,y0-rh,px,y0);c.fill();
      }
      label(c,'0',px,y0+13,'left','#8293af',11);
      label(c,'100%',px+panel,y0-rh-7,'right','#8293af',10);
      label(c,span/2+' ms',px+panel,y0+13,'right','#8293af',11);
      label(c,'τ '+lag+' ms   ·   m '+cfg.dim,px,py+size*.925,'left','#a2b3d1',short?11:13);
    }
    if(row.valid)this.renderer.probeAt(state,(u,v)=>{
      const i=Math.round(u*(n-1)),j=Math.round((1-v)*(n-1));
      const d=row.dist[i*n+j];
      return timeName((n-i-1)*row.dt)+' / '+timeName((n-j-1)*row.dt)+' ms\n'+
        'd '+d.toFixed(3)+'   '+(i===j?'主对角线':d<=cfg.eps?'递归':'非递归');
    });
  }
}
