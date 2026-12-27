import {examples, signal} from './daily-sounds.ts';
import {binaural, streaming, type Stimulus} from './listening-labs.ts';
import {fs, gate, initial, level, random, sine, wave, type AudioTrack} from './studio/core.ts';
import {sounds} from './studio/sounds.ts';

export {fs};

// Generate only the requested sound. A/B comparisons share the same noise seed,
// fades and playback gain. Never normalize a masked target separately.
function repeat(stimulus:Stimulus, seconds:number) {
  return stimulus.channels.map(fn=>wave(seconds,t=>fn(t%stimulus.period)));
}
function masking(withNoise:boolean) {
  const rng=random(80);
  // Ring a narrow band around 800 Hz with a fixed white-noise input.
  const pole=.96, feedback=2*pole*Math.cos(2*Math.PI*800/fs);
  let x=0, y=0;
  const noise=level(wave(2,()=>{
    const sample=rng()-.5+feedback*x-pole*pole*y;
    y=x; x=sample;
    return sample;
  }),.028);
  return wave(2,t=>{
    const target=.009*sine(800,t)*(gate(t-.35,.3,.02)+gate(t-1.25,.3,.02));
    return target+(withNoise?noise[Math.round(t*fs)]*gate(t,2,.02):0);
  });
}

function room(wet:boolean) {
  const state=initial('room');
  const rng=random(37);
  state.a=wave(1.32,t=>{
    const u=t%.44;
    const knock=.065*sine(420,u)+.035*sine(735,u)+.055*(rng()-.5);
    return knock*gate(u,.12,.002)*Math.exp(-40*u);
  });
  const output=sounds.room.run([7,1.6,.5],state).audio!['房间模拟'][0];
  if(wet)return output;
  const dry=new Float32Array(output.length);
  dry.set(state.a);
  return dry;
}

export function renderDemo(film:string, index:number): AudioTrack {
  const preset=examples.find(item=>item.film===film);
  if(preset){
    const tone=signal(preset.variants[index].tones);
    return [wave(2,t=>.05*tone(t)*gate(t,2,.02))];
  }
  const b=index===1;
  switch(film){
    case 'masking': return [masking(b)];
    case 'spatial-hearing': return repeat(binaural(b?-500:500,0,400),2.4);
    case 'frequency-resolution': return [wave(1.5,t=>
      .05*(sine(500,t)*gate(t,.6,.02)+sine(b?510:500,t-.9)*gate(t-.9,.6,.02)))];
    case 'gap-detection': {
      const rng=random(38);
      // 2 ms ramps on each side of the 30 ms silent interval.
      return [wave(1.5,t=>.09*(rng()-.5)*gate(t,1.5,.02)*(b?1-gate(t-.733,.034,.002):1))];
    }
    case 'shepard-scale': {
      const track=sounds.shepard.run([650,1,index],initial('shepard')).audio!['试听循环'][0];
      return [track.map(v=>.03*v)];
    }
    case 'room-acoustics': return [room(b)];
    case 'auditory-scene-analysis': return repeat(streaming(7,b?100:200).signal,5.6);
    case 'auditory-illusion': {
      const tracks=sounds.continuity.run([180,500,5],initial('continuity')).audio!;
      return [tracks[b?'噪声填补':'静默中断'][0].map(v=>.037*v)];
    }
    default: throw new Error('Unknown synthesized preview: '+film);
  }
}
