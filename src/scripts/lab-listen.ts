import type { Stimulus } from '../lib/listening-labs';

export function listen(getStimulus: ()=>Stimulus, onTime?: (t:number|null)=>void) {
  const play=document.querySelector<HTMLButtonElement>('.adjust .play')!;
  const message=document.querySelector<HTMLElement>('.adjust [role=status]')!;
  const original=play.textContent;
  let audio: AudioContext|undefined;
  let current: { source:AudioBufferSourceNode; gain:GainNode; end:number } | undefined;
  let frame=0;
  function stop() {
    if(!current || !audio) return;
    current.gain.gain.setTargetAtTime(0,audio.currentTime,.003);
    current.source.stop(audio.currentTime+.02);
    current=undefined;
    cancelAnimationFrame(frame);
    onTime?.(null);
    message.textContent='试听已结束。可以换一组参数再听。';
    play.textContent=original;
  }
  function start(ctx:AudioContext, end?:number) {
    const {seconds,period,channels}=getStimulus();
    const buffer=ctx.createBuffer(channels.length,Math.round(period*48000),48000);
    channels.forEach((sample,i)=>{
      const data=buffer.getChannelData(i);
      for(let j=0;j<data.length;j++) data[j]=sample(j/buffer.sampleRate);
    });
    const t=ctx.currentTime;
    const until=end ?? t+seconds;
    if (until<=t+.04) return;
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    source.buffer=buffer;
    source.loop=true;
    source.connect(gain).connect(ctx.destination);
    gain.gain.setValueAtTime(0,t).linearRampToValueAtTime(1,t+.01);
    // Use a separate tail so an early stop can also fade smoothly.
    gain.gain.setTargetAtTime(0,until-.018,.003);
    current={source,gain,end:until};
    source.onended=()=>{if(current?.source===source) stop();};
    source.start(t);
    source.stop(until);
    play.textContent='停止试听';
    message.textContent='正在播放。切换参数可直接比较。';
    function tick(){
      onTime?.((ctx.currentTime-t)%period);
      frame=requestAnimationFrame(tick);
    }
    if(onTime) tick();
  }
  play.onclick=async()=>{
    if(current) return stop();
    play.disabled=true;
    try {
      audio??=new AudioContext();
      await audio.resume();
      if(!document.hidden) start(audio);
    } catch {
      message.textContent='无法播放，请检查浏览器音频权限。仍可观察图示。';
    } finally {play.disabled=false;}
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();});
  return (reset=false)=>{
    if(!current || !audio) return;
    const {end}=current;
    stop();
    if(!reset) start(audio,end);
  };
}
