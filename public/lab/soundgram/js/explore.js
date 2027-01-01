/* Signal models for the mathematics views. Time is always in source samples. */
'use strict';
const LabDSP=(()=>{
  const {sample,FFT,clamp,db,frequency,fraction}=typeof module!=='undefined'?require('./dsp.js'):DSP;
  const tau=2*Math.PI;
  const logBand=(lo,hi,t)=>lo*(hi/lo)**t;
  const logPos=(lo,hi,f)=>Math.log(f/lo)/Math.log(hi/lo);

  class Wavelet {
    constructor(src,{cycles=9,labTop=8000}={}){
      this.src=src;
      this.hop=Math.round(src.rate/160);
      this.lo=62.5;
      this.hi=Math.min(labTop,src.rate/3);
      this.rows=1+Math.ceil(Math.log2(this.hi/this.lo)*16);
      this.filters=Array.from({length:this.rows},(_,i)=>{
        const f=this.freq(i/(this.rows-1));
        const sigma=cycles*src.rate/(tau*f);
        const half=Math.ceil(sigma*3.5);
        // Exploit the even real part and the odd imaginary part.
        const re=new Float32Array(half+1),im=new Float32Array(half+1);
        let area=1;
        const bias=Math.exp(-.5*cycles*cycles);
        re[0]=1-bias;
        for(let j=1;j<=half;j++){
          const g=Math.exp(-.5*(j/sigma)**2),a=tau*f*j/src.rate;
          re[j]=g*(Math.cos(a)-bias);
          im[j]=g*Math.sin(a);
          area+=2*g;
        }
        return {re,im,norm:4/(area*area)};
      });
      this.latency=this.filters[0].re.length-1;
      this.input=new Float32Array(2*this.latency+1);
    }
    freq(u){return logBand(this.lo,this.hi,u);}
    pos(f){return logPos(this.lo,this.hi,f);}
    get(k){
      const x=this.input,m=this.latency,begin=k*this.hop-m;
      for(let i=0;i<x.length;i++) x[i]=sample(this.src,begin+i);
      const data=new Float32Array(this.rows);
      for(let i=0;i<this.rows;i++){
        const {re,im,norm}=this.filters[i];
        let a=x[m]*re[0],b=0;
        for(let j=1;j<re.length;j++){
          const left=x[m-j],right=x[m+j];
          a+=(left+right)*re[j];
          b+=(left-right)*im[j];
        }
        data[i]=db((a*a+b*b)*norm);
      }
      return {data};
    }
  }

  class Reassigned {
    constructor(src,{reFFT=1024,labTop=8000,scale='erb'}={}){
      this.src=src; this.n=reFFT;
      this.hop=Math.max(128,reFFT/8);
      this.reach=(reFFT/2)/this.hop;
      this.latency=reFFT; // Last complete time bin needs all overlapping windows.
      this.rows=448; this.scale=scale;
      this.hi=Math.min(labTop,src.rate/2);
      this.lo=this.freq(0);
      this.input=new Float32Array(reFFT);
      this.mag=new Float32Array(reFFT/2+1);
      this.temp=new Float32Array(this.mag.length);
      this.main=new FFT(reFFT);this.time=new FFT(reFFT);this.deriv=new FFT(reFFT);
      for(let i=0;i<reFFT;i++){
        this.time.window[i]=this.main.window[i]*(i-reFFT/2);
        this.deriv.window[i]=Math.PI/reFFT*Math.sin(tau*i/reFFT);
      }
      this.cache=new Map();
    }
    freq(u){return frequency(u,this.scale,this.hi);}
    pos(f){return fraction(f,this.scale,this.hi);}
    transform(k){
      const {n,hop,input,mag,main,time,deriv,src}=this;
      const begin=k*hop-n/2;
      for(let i=0;i<n;i++) input[i]=sample(src,begin+i);
      main.power(input,mag);
      time.power(input,this.temp);
      deriv.power(input,this.temp);
      const points=Array.from({length:2*this.reach+1},()=>[]);
      for(let j=1;j<n/2;j++){
        if(mag[j]<1e-11) continue;
        const a=main.re[j],b=main.im[j],den=a*a+b*b;
        const dt=(time.re[j]*a+time.im[j]*b)/den;
        const freqHz=src.rate*(j/n-(deriv.im[j]*a-deriv.re[j]*b)/(den*tau));
        if(Math.abs(dt)>n/2 || freqHz<this.lo || freqHz>this.hi)continue;
        const shift=Math.round(dt/hop);
        points[shift+this.reach].push(Math.round(this.pos(freqHz)*(this.rows-1)),mag[j]*main.powerFactor*2);
      }
      return points;
    }
    get(k){
      const data=new Float32Array(this.rows);
      // Each analysed frame is shared by the destination columns it touches.
      for(let i=-this.reach;i<=this.reach;i++){
        const index=k+i;
        if(!this.cache.has(index)){
          if(this.cache.size>=64) this.cache.delete(this.cache.keys().next().value);
          this.cache.set(index,this.transform(index));
        }
        const hits=this.cache.get(index)[this.reach-i];
        for(let j=0;j<hits.length;j+=2)data[hits[j]]+=hits[j+1];
      }
      for(let j=0;j<data.length;j++) data[j]=db(data[j]);
      return {data};
    }
  }

  // Low-pass FIR before pitch analysis at approximately 12 kHz.
  function lowpass(step){
    const radius=5*step,fc=.42/step;
    const a=new Float32Array(2*radius+1);
    let sum=0;
    for(let i=-radius;i<=radius;i++){
      const window=.42+.5*Math.cos(Math.PI*i/radius)+.08*Math.cos(tau*i/radius);
      a[radius+i]=window*(i?Math.sin(tau*fc*i)/(Math.PI*i):2*fc);
      sum+=a[radius+i];
    }
    return a.map(v=>v/sum);
  }
  class Pitch {
    constructor(src,{pitchBand='50-1200',yinGate=.22}={}){
      this.src=src; this.gate=yinGate;
      [this.lo,this.hi]=pitchBand.split('-').map(Number);
      this.rows=196;
      this.hop=Math.round(src.rate*.01);
      this.step=Math.max(1,Math.floor(src.rate/12000));
      this.rate=src.rate/this.step;
      this.taps=lowpass(this.step);
      this.last=Math.ceil(this.rate/this.lo);
      this.first=Math.floor(this.rate/this.hi);
      this.n=Math.max(this.last,Math.ceil(.02*this.rate));
      this.samples=new Float32Array(this.n+this.last+1);
      this.d=new Float64Array(this.last+2);
      this.cm=new Float64Array(this.last+2);
      this.input=new Float32Array((this.samples.length-1)*this.step+this.taps.length);
      this.latency=0;
    }
    freq(u){return logBand(this.lo,this.hi,u);}
    pos(f){return logPos(this.lo,this.hi,f);}
    get(k){
      const {n,d,cm,taps,input,samples:x,step,rate}=this;
      const begin=k*this.hop-input.length;
      for(let i=0;i<input.length;i++) input[i]=sample(this.src,begin+i);
      let energy=0;
      for(let j=0;j<x.length;j++){
        let s=0;
        for(let i=0;i<taps.length;i++)s+=input[j*step+i]*taps[i];
        x[j]=s;energy+=s*s;
      }
      const row={data:new Float32Array(this.rows),pitch:0,clarity:0};
      if(energy/x.length<1e-8) return row;
      cm[0]=1;
      let sum=0;
      for(let lag=1;lag<=this.last+1;lag++){
        let diff=0;
        for(let i=0;i<n;i++)diff+=(x[i]-x[i+lag])**2;
        d[lag]=diff;sum+=diff;
        cm[lag]=sum>1e-14?lag*diff/sum:1;
      }
      for(let i=0;i<this.rows;i++){
        const p=rate/this.freq(i/(this.rows-1));
        const j=Math.floor(p);
        row.data[i]=clamp(1-cm[j]-(cm[j+1]-cm[j])*(p-j));
      }
      // Unvoiced frames stay blank. Do not force a best pitch in noise.
      for(let j=this.first;j<=this.last;j++){
        if(cm[j]>=this.gate || cm[j]>cm[j-1] || cm[j]>=cm[j+1])continue;
        const offset=clamp(.5*(d[j-1]-d[j+1])/(d[j-1]-2*d[j]+d[j+1])||0,-.5,.5);
        const f=rate/(j+offset);
        if(f>=this.lo*.999 && f<=this.hi*1.001){
          row.pitch=clamp(f,this.lo,this.hi);
          row.clarity=clamp(1-cm[j]);
        }
        break;
      }
      return row;
    }
  }

  // Fractional-sample lag keeps the requested delay at different sample rates.
  function embedding(src,end,span,lag,dim=3,count=0,average=0) {
    const duration=Math.round(span*src.rate/1000);
    const n=count||duration,delta=src.rate*lag/1000;
    const width=Math.max(1,Math.round(average*src.rate/1000));
    const margin=Math.ceil(delta*(dim-1))+width;
    const a=new Float32Array(margin+duration);
    const start=end-a.length;
    let sum=0;
    for(let i=0;i<a.length;i++){
      sum+=sample(src,start+i);
      if(i>=width)sum-=sample(src,start+i-width);
      a[i]=sum/width;
    }
    const values=new Float32Array(n*dim);
    let max=0,mean=0,squares=0;
    for(let i=0;i<n;i++){
      const t=margin+i*(duration-1)/(n-1);
      for(let j=0;j<dim;j++){
        const p=t-j*delta,left=Math.floor(p);
        const v=a[left]+((a[left+1]??a[left])-a[left])*(p-left);
        values[i*dim+j]=v;
        mean+=v;squares+=v*v;
        max=Math.max(max,Math.abs(v));
      }
    }
    const sigma=Math.sqrt(Math.max(0,squares/values.length-(mean/values.length)**2));
    return {values,n,dim,max,sigma,dt:(duration-1)*1000/(src.rate*(n-1))};
  }

  function recurrence(points,epsilon){
    const {values,n,dim,sigma}=points;
    const dist=new Float32Array(n*n),profile=new Float32Array(n);
    const valid=sigma>=1e-5;
    if(!valid)return {dist,profile,valid,rr:null,det:null,longest:0};
    const norm=sigma*Math.sqrt(dim);
    let hits=0,diag=0,longest=0;
    // Walk each off-diagonal once, then mirror it. Exclude self matches.
    for(let shift=1;shift<n;shift++){
      let run=0,total=0;
      for(let i=0;i<n-shift;i++){
        const j=i+shift;
        let square=0;
        for(let a=0;a<dim;a++)square+=(values[dim*i+a]-values[dim*j+a])**2;
        const d=dist[i*n+j]=dist[j*n+i]=Math.fround(Math.sqrt(square)/norm);
        if(d<=epsilon){
          run++;total++;
          if(run===3)diag+=3;
          if(run>3)diag++;
          longest=Math.max(longest,run);
        }else run=0;
      }
      hits+=total;
      profile[shift]=total/(n-shift);
    }
    return {dist,profile,valid,rr:2*hits/(n*(n-1)),det:hits?diag/hits:null,longest};
  }
  // Two non-musical test signals with known structure for the live views.
  function experiment(kind,rate) {
    const x=new Float32Array(8*rate);
    let q=.7,v=0;
    const step=tau*168/(1.2*rate);
    for(let i=0;i<x.length;i++){
      const s=i/rate;
      const edge=clamp(Math.min(s,8-s)/.015);
      const change=clamp((s-3.9)/.2);
      if(kind==='harmonics'){
        // Analytic phase integral, f0 = 220 - 100 cos(πs/2). Remove only H1.
        const a=tau*220*s-400*Math.sin(Math.PI*s/2);
        x[i]=edge*(.14*(1-change)*Math.sin(a)+.10*Math.sin(a*2)+
          .08*Math.sin(a*3)+.05*Math.sin(a*4)+.035*Math.sin(a*5));
      }else{
        // Double-well Duffing oscillator. Integrate in dimensionless time
        // with RK4, and sonify velocity so the two wells do not add DC.
        const gamma=.18+.17*change,dt=step,t=i*dt;
        const force=(t,q,v)=>q-q*q*q-.2*v+gamma*Math.cos(1.2*t);
        const a1=force(t,q,v),v2=v+dt*a1/2;
        const a2=force(t+dt/2,q+dt*v/2,v2),v3=v+dt*a2/2;
        const a3=force(t+dt/2,q+dt*v2/2,v3),v4=v+dt*a3;
        const a4=force(t+dt,q+dt*v3,v4);
        q+=dt*(v+2*v2+2*v3+v4)/6;
        v+=dt*(a1+2*a2+2*a3+a4)/6;
        x[i]=edge*v*.24;
      }
    }
    return x;
  }
  return {Wavelet,Reassigned,Pitch,embedding,recurrence,experiment};
})();
if(typeof module!=='undefined')module.exports=LabDSP;
