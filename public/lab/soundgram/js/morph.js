/* n³ SoundGram | Morphing Orbit. Analysis always runs on the original signal. */
'use strict';
const MorphOrbit = (() => {
  const {clamp, db, interpolate} = typeof module!=='undefined' ? require('./dsp.js') : DSP;
  const tau=2*Math.PI, half=240, steps=2*half, layers=40;
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>t*t*(3-2*t);

  // Each index is used twice, once on each half of the ring. Peak-preserving
  // bin intervals keep narrow high-frequency lines visible on a log scale.
  class Band {
    constructor(stft,low,high,scale,range) {
      this.stft=stft;
      this.low=low; this.high=high; this.scale=scale; this.range=range;
      this.cache=new WeakMap();
      const hz=stft.hz;
      this.first=Math.ceil(low/hz);
      this.last=Math.floor(high/hz);
      this.resolved=this.first<=this.last;
      this.bins=Array.from({length:half+1},(_,j)=>({
        left:Math.ceil(this.freq((j-.5)/half)/hz),
        right:Math.floor(this.freq((j+.5)/half)/hz),
        mid:this.displayBin(this.freq(j/half))
      }));
    }
    displayBin(freq) {
      const b=freq/this.stft.hz;
      return this.resolved?clamp(b,this.first,this.last):b;
    }
    freq(u) {
      u=clamp(u);
      if(u===0 || u===1 || this.scale==='linear') return mix(this.low,this.high,u);
      const k=this.scale==='log'?0:230;
      return (this.low+k)*((this.high+k)/(this.low+k))**u-k;
    }
    get(k) {
      const frame=this.stft.get(k);
      const cached=this.cache.get(frame);
      if(cached?.k===k) return cached;
      const {power}=frame;
      const hz=this.stft.hz;
      let total=0,best=this.first;
      for(let i=this.first;i<=this.last;i++){
        total+=power[i];
        if(power[i]>power[best]) best=i;
      }
      let offset=0;
      if(best>0 && best<power.length-1){
        const a=db(power[best-1]),b=db(power[best]),c=db(power[best+1]);
        offset=clamp(.5*(a-c)/(a-2*b+c)||0,-.5,.5);
      }
      const peak=this.resolved && power[best]>1e-12?clamp((best+offset)*hz,this.low,this.high):0;
      const rms=db(total*this.stft.fft.powerFactor);
      const detail=new Float32Array(half+1),curve=new Float32Array(half+1);
      for(let j=0;j<=half;j++){
        const {left,right,mid}=this.bins[j];
        let magnitude=interpolate(power,mid);
        for(let b=left;b<=right;b++) magnitude=Math.max(magnitude,power[b]);
        detail[j]=clamp(1+db(magnitude)/this.range);
      }
      // Smooth only the ribbons. Fine radial strands retain the unsmoothed peaks.
      for(let j=0;j<=half;j++){
        let v=0;
        for(let r=-5;r<=5;r++) v+=detail[clamp(j+r,0,half)]*(6-Math.abs(r));
        curve[j]=v/36;
      }
      const row={k,peak,rms,detail,curve};
      this.cache.set(frame,row);
      return row;
    }
  }

  // A profile is a field of radii over angle and history. Interpolating
  // whole profiles lets us change the petal count without breaking the seam.
  function profile(n,phase,wind,depth,fold,accent) {
    const field=new Float32Array((layers+1)*steps);
    for(let i=0;i<=layers;i++){
      const q=i/layers;
      for(let j=0;j<steps;j++){
        const a=j*tau/steps;
        const f=n*a+phase+wind*(q-.5);
        const r=Math.cos(f);
        const crest=mix(r,2*((r+1)*.5)**2-1,fold);
        field[i*steps+j]=depth*((.64+.48*q)*crest+
          .30*Math.sin(accent*a-phase-q*3.6)+.16*Math.cos(f*2+q*5));
      }
    }
    return field;
  }
  function palettePaint(c,colors,x,y,turn,r) {
    const dx=Math.cos(turn)*r,dy=Math.sin(turn)*r;
    const g=c.createLinearGradient(x-dx,y-dy,x+dx,y+dy);
    colors.forEach((color,j)=>g.addColorStop(j/(colors.length-1),color));
    return g;
  }

  class Scene {
    constructor() {
      this.reset();
      this.x=new Float32Array(steps);
      this.y=new Float32Array(steps);
      this.radii=new Float32Array(steps);
      this.inner=new Float32Array(steps);
      this.dust=Float32Array.from({length:3200*4},()=>Math.random());
      this.slowFrames=0;
    }
    measureFrame(ms) {
      // Reduce only decorative detail on slow canvases, never the live bins.
      // Wait for sustained delays so one slow frame cannot toggle the quality.
      if(ms<200 && this.slowFrames<12) this.slowFrames=clamp(this.slowFrames+(ms>46?1:-1),0,12);
    }
    reset() {
      this.turn=0; this.spread=1; this.clock=0;
      this.count=5;
      this.start=this.target=profile(5,1.3,-4.1,.15,.15,3);
      this.blend=1;
    }
    shuffle(instant=false) {
      const n=(this.count-2+1+Math.floor(Math.random()*7))%8+2;
      this.count=n;
      const direction=Math.random()<.5?-1:1;
      if(this.blend===1) this.start=this.target;
      else {
        const t=smooth(this.blend);
        this.start=this.start.map((v,i)=>mix(v,this.target[i],t));
      }
      this.target=profile(n,Math.random()*tau,direction*(1.1+6.6*Math.random()),
        .10+.078*Math.random(),Math.random(),Math.random()<.5?n+2:Math.max(2,n-3));
      this.blend=instant?1:0;
      this.clock=0;
    }
    advance(seconds,period) {
      this.clock+=seconds;
      if(this.clock>=period) this.shuffle();
      this.blend=clamp(this.blend+seconds/Math.min(2.5,period*.43));
    }
    drag(turn,spread,dx,dy,size) {
      this.turn=turn+dx*5/size;
      this.spread=clamp(spread-dy*3/size,.08,1.65);
    }
    draw(state,stft,colors) {
      const {c,w,h,small,cfg,latest,time,pointer}=state;
      const {orbitLow,orbitHigh,scale,range}=cfg;
      const prev=this.band;
      if(!prev || prev.stft!==stft || prev.low!==orbitLow || prev.high!==orbitHigh ||
          prev.scale!==scale || prev.range!==range){
        this.band=new Band(stft,orbitLow,orbitHigh,scale,range);
      }
      const front=this.band.get(latest);
      const energy=clamp(1+front.rms/65);
      const compact=small || this.slowFrames>=12;
      const cx=w*.5,cy=h*.51;
      const R=Math.min((h-(small?62:47))*.49,w*.46);
      const stretch=1+clamp(w/h-1)*.22;
      const {x,y,radii,inner,turn,spread}=this;
      const twist=.44*Math.sin(turn*1.3);
      const t=smooth(this.blend);
      c.save();
      c.translate(cx,cy);
      c.scale(stretch,1);
      const paint=palettePaint(c,colors,0,0,turn,.553*R);
      c.globalCompositeOperation='lighter';
      const halo=c.createRadialGradient(0,0,0,0,0,1.22*R);
      halo.addColorStop(0,colors[1]+'00');
      halo.addColorStop(.20,colors[2]+'00');
      halo.addColorStop(.47,colors[2]+'2d');
      halo.addColorStop(.76,colors[3]+'15');
      halo.addColorStop(1,colors[0]+'00');
      c.globalAlpha=.45+.55*energy;
      c.fillStyle=halo;c.fillRect(-1.23*R,-1.23*R,2.46*R,2.46*R);
      c.strokeStyle=paint;c.fillStyle=paint;
      c.lineJoin='round';
      for(let j=0;j<steps;j++){
        const a=tau*(j/steps-.5)+turn;
        x[j]=Math.cos(a);y[j]=Math.sin(a);
      }
      const pulse=.268+.078*energy;
      const waveStrength=.54+.46*energy;
      // Newest spectrum faces the hollow centre. Older spectra fan into
      // individually curved filaments, keeping their own frequency data.
      for(let i=layers;i>=0;i-=compact?2:1){
        const q=i/layers;
        const data=i?this.band.get(latest-Math.round(q*cfg.trail/stft.dt)):front;
        const rot=q*twist,cos=Math.cos(rot),sin=Math.sin(rot);
        c.beginPath();
        // The sharp current contour keeps the full angular resolution.
        // Historical ribbons are already smoothed over eleven samples.
        for(let j=0;j<steps;j+=i ? 2 : 1){
          const b=half-Math.abs(half-j);
          const idx=i*steps+j;
          const warp=mix(this.start[idx],this.target[idx],t)*spread*waveStrength;
          const v=data.curve[b],fine=data.detail[b]-v;
          // Taper extreme peaks so an expanded shape stays within the canvas.
          const r=pulse+q*(.19+.075*spread)+warp+(.18+.086*q)*v+fine*(i ? .058 : .154);
          const dist=R*(r>.89 ? .89+.16*Math.tanh((r-.89)/.16) : Math.max(.125,r));
          c.lineTo(dist*(x[j]*cos-y[j]*sin),dist*(y[j]*cos+x[j]*sin));
          if(i===0){
            radii[j]=dist;
            inner[j]=R*(pulse+.76*warp+.137*v);
          }
        }
        c.closePath();
        c.globalAlpha=i?(.22+.22*(1-q)**2+.19*q**9)*(.29+.82*energy)*(compact?1.32:1):.96;
        c.lineWidth=i ? .94 : 1.48;
        c.stroke();
      }
      // A second set of fine strands connects to the current contour. Phase
      // offsets create folds whose width responds to the neighbouring bins.
      const ribbons=compact?9:15;
      c.lineWidth=.86;
      for(let i=0;i<ribbons;i++){
        const f=i/(ribbons-1),bend=(1-f)*(.09+.07*Math.sin(turn));
        const cs=Math.cos(bend),sn=Math.sin(bend);
        c.globalAlpha=(.13+.12*Math.abs(2*f-1))*(.16+energy);
        c.beginPath();
        for(let j=0;j<steps;j+=2){
          const b=half-Math.abs(half-j);
          const lift=.028*Math.sin(8*tau*j/steps+f*3.6+turn)*spread;
          const r=inner[j]+R*(lift+.036*f+.16*(f-.45)*front.curve[b]);
          c.lineTo(r*(cs*x[j]+sn*y[j]),r*(cs*y[j]-sn*x[j]));
        }
        c.closePath(); c.stroke();
      }
      // Radial hairs and dust move outward from the instantaneous spectral line.
      c.globalAlpha=.18+.22*energy;
      c.lineWidth=.8;c.beginPath();
      for(let j=0;j<steps;j++){
        const v=front.detail[half-Math.abs(half-j)];
        const d=radii[j],end=d+R*(v*.22+.012);
        c.moveTo(x[j]*d,y[j]*d);c.lineTo(x[j]*end,y[j]*end);
      }
      c.stroke();
      for(let k=0;k<(small?1400:compact?2100:3200)*4;k+=4){
        const j=Math.floor(this.dust[k]*steps),v=front.detail[half-Math.abs(half-j)];
        const p=(this.dust[k+1]+time*(.105+this.dust[k+2]*.2))%1;
        const bright=this.dust[k+3]>.981;
        const size=(.48+this.dust[k+3]**5*2.45)*Math.min(1,R/165);
        const dist=radii[j]+R*(.06*v+p*p*(.8+1.6*this.dust[k+2]));
        c.globalAlpha=clamp((.33+v*1.4)*energy*(1-p*p));
        const px=dist*x[j],py=dist*y[j];
        c.fillRect(px-size/2,py-size/2,size,size);
        if(bright) {
          c.globalAlpha*=.44;
          c.fillRect(px-size*1.65,py-.45,size*3.3,.9);
          c.fillRect(px-.4,py-size*1.8,.8,size*3.6);
        }
      }
      c.restore();
      if(pointer) {
        const dx=(pointer.x-cx)/stretch,dy=pointer.y-cy;
        const a=Math.atan2(dy,dx)-turn;
        const u=1-Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))/Math.PI;
        const d=Math.hypot(dx,dy)/R;
        if(d<1.18 && d>.08){
          const freq=this.band.freq(u);
          const level=db(interpolate(state.frame.power,this.band.displayBin(freq)));
          const j=Math.round((Math.atan2(dy,dx)-turn+Math.PI)*steps/tau);
          const i=(j%steps+steps)%steps;
          const px=cx+x[i]*radii[i]*stretch,py=cy+y[i]*radii[i];
          c.strokeStyle='#f5ffff8a'; c.lineWidth=1;c.beginPath();
          c.moveTo(pointer.x,pointer.y);c.lineTo(px,py);c.stroke();
          c.fillStyle='#efffff'; c.beginPath();c.arc(px,py,3,0,tau);c.fill();
          c.textAlign='center';c.textBaseline='middle';
          c.font='bold '+(small?13:17)+'px Consolas, monospace';c.fillText(Math.round(freq)+' Hz',cx,cy-9);
          c.font=(small?10:12)+'px Consolas, monospace';c.fillStyle='#b1c5da';
          c.fillText((level<-140?'−∞':level.toFixed(1))+' dBFS',cx,cy+10);
        }
      }
      return front;
    }
  }
  return {Band,Scene};
})();
if(typeof module!=='undefined') module.exports=MorphOrbit;
