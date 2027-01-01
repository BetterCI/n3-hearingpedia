/* n³ SoundGram — illustrative Atomic Speech Model (ASM).
 * See README for the analysis filter, event rate and synthesis conventions.
 */
'use strict';
const AtomicSpeech = (() => {
  const dsp = typeof module !== 'undefined' ? require('./dsp.js') : DSP;
  const nBands=32, tau=2*Math.PI;
  const centers=Array.from({length:nBands},(_,i)=>355*(8030/355)**(i/(nBands-1))-230);

  // Complex Gaussian bandpass filters. Evaluate only at the sampling instants.
  function kernel(fc,fs) {
    const erb=24.7*(1+0.00437*fc);
    const sigma=dsp.clamp(1/(tau*.56*erb),.0005,.007);
    const half=Math.ceil(3.5*sigma*fs);
    const x=new Float32Array(2*half+1),y=new Float32Array(x.length);
    let sum=0;
    for(let j=-half;j<=half;j++){
      const u=j/fs, g=Math.exp(-.5*(u/sigma)**2);
      x[j+half]=g*Math.cos(tau*fc*u);
      y[j+half]=g*Math.sin(tau*fc*u);
      sum+=g;
    }
    return {half,x,y,scale:2/sum};
  }
  const filterbanks=new Map();
  function filters(fs) {
    if(!filterbanks.has(fs)) filterbanks.set(fs,centers.map(f=>kernel(f,fs)));
    return filterbanks.get(fs);
  }

  class Model {
    constructor(source,{atomRate=160,atomPeaks=4,atomSigma=3,atomSpan=2}={}) {
      this.src=source;
      this.rate=source.rate;
      this.fps=atomRate/atomPeaks;
      this.hop=source.rate/this.fps;
      this.peaks=atomPeaks;
      this.sigma=atomSigma/1000;
      this.span=atomSpan;
      this.bank=filters(this.rate);
      this.half=this.bank[0].half;
      this.samples=new Float32Array(2*this.half+1);
      this.levels=new Float32Array(nBands);
      this.frames=new Array(Math.ceil((atomSpan+.1)*this.fps)+3);
      this.order=Array.from(centers.keys());
    }
    get(k) {
      const slot=(k%this.frames.length+this.frames.length)%this.frames.length;
      if(this.frames[slot]?.k===k) return this.frames[slot].events;
      const center=Math.round((k+.5)*this.hop);
      const events=[];
      this.frames[slot]={k,events};
      if(center<0 && (this.src.live || !this.src.wrap || this.src.kind==='file')) return events;
      for(let i=0;i<this.samples.length;i++) {
        this.samples[i]=dsp.sample(this.src,center+i-this.half);
      }
      for(let i=0;i<nBands;i++){
        const {x,y,half,scale}=this.bank[i];
        let re=0,im=0;
        const start=this.half-half;
        for(let j=0;j<x.length;j++){
          const s=this.samples[start+j];
          re+=x[j]*s;im+=y[j]*s;
        }
        this.levels[i]=Math.hypot(re,im)*scale;
      }
      this.order.sort((a,b)=>this.levels[b]-this.levels[a]||a-b);
      const gate=Math.max(1e-4,this.levels[this.order[0]]*.01);
      for(let p=0;p<this.peaks;p++) {
        const band=this.order[p],amp=this.levels[band];
        if(amp<gate) break;
        events.push({center,band,fc:centers[band],amp});
      }
      return events;
    }
    window(time) {
      // Hold back the live analysis by half a kernel to avoid using future samples.
      const delay=this.src.live?this.half:0;
      const end=Math.round(time*this.rate)-delay;
      const length=Math.round(this.span*this.rate),start=end-length;
      const events=[];
      for(let k=Math.floor(start/this.hop);k<=Math.floor(end/this.hop);k++){
        const center=Math.round((k+.5)*this.hop);
        if(center>=start && center<end) events.push(...this.get(k));
      }
      return {start,end,length,events,fs:this.rate,sigma:this.sigma};
    }
    render(view) {
      const {start,length,events,fs,sigma}=view;
      const original=new Float32Array(length),output=new Float32Array(length);
      const radius=Math.ceil(fs*sigma*4);
      const tones=new Map();
      for(const {center,band,fc,amp} of events){
        if(!tones.has(band)){
          const tone=new Float32Array(2*radius+1);
          for(let i=-radius;i<=radius;i++) {
            const t=i/fs;
            tone[i+radius]=Math.exp(-.5*(t/sigma)**2)*Math.cos(tau*fc*t);
          }
          tones.set(band,tone);
        }
        const tone=tones.get(band),base=center-start-radius;
        const last=Math.min(length-base,tone.length);
        for(let j=Math.max(0,-base);j<last;j++) output[base+j]+=tone[j]*amp;
      }
      // Match energies for audition, reserving peak headroom. Identical edge
      // ramps avoid a click when looping or replaying the visible interval.
      let a=0,b=0,max=0;
      for(let i=0;i<length;i++){
        const weight=Math.min(1,i/(.004*fs),(length-1-i)/(.004*fs));
        original[i]=weight*dsp.sample(this.src,start+i);
        output[i]*=weight;
        a+=original[i]**2;b+=output[i]**2;
        max=Math.max(max,Math.abs(output[i]));
      }
      const gain=b?Math.min(.95/max,Math.sqrt(a/b)):0;
      for(let i=0;i<length;i++) output[i]*=gain;
      return {original,output,gain};
    }
  }

  function wav(samples,rate) {
    const buf=new ArrayBuffer(44+samples.length*2),d=new DataView(buf);
    const ascii=(pos,s)=>{for(let i=0;i<s.length;i++)d.setUint8(pos+i,s.charCodeAt(i));};
    ascii(0,'RIFF');d.setUint32(4,buf.byteLength-8,true);ascii(8,'WAVEfmt ');
    d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);
    d.setUint32(24,rate,true);d.setUint32(28,rate*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);
    ascii(36,'data');d.setUint32(40,2*samples.length,true);
    for(let i=0;i<samples.length;i++) d.setInt16(44+2*i,Math.round(dsp.clamp(samples[i],-1,1)*32767),true);
    return buf;
  }
  function csv(view,gain) {
    const rows=['sample_index,time_s,band,frequency_hz,amplitude,sigma_ms,phase_rad,output_gain,sample_rate_hz,window_samples'];
    for(const e of view.events){
      const sample=e.center-view.start;
      rows.push([sample,sample/view.fs,e.band+1,e.fc,e.amp,view.sigma*1000,0,gain,view.fs,view.length].join(','));
    }
    return rows.join('\r\n')+'\r\n';
  }
  return {Model,centers,wav,csv};
})();
if (typeof module!=='undefined') module.exports=AtomicSpeech;
