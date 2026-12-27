// Build-time plots. Use audio samples for the waveforms and envelopes, and
// label the two pitch diagrams separately so a step is not read as loudness.
import {readFileSync} from 'node:fs';
import {examples,trace} from './daily-sounds.ts';
import {renderDemo,fs} from './demo-audio.ts';
import {speechFile} from './home-demos.ts';
import {outline} from './studio/core.ts';

function speech(index:number){
  const file=readFileSync('public/'+speechFile(index));
  if(file.toString('ascii',36,40)!=='data'||file.readUInt32LE(24)!==fs||
    file.readUInt16LE(22)!==1||file.readUInt16LE(34)!==16)throw new Error('Unexpected speech WAV format');
  return Float32Array.from({length:(file.length-44)/2},(_,i)=>file.readInt16LE(44+2*i)/32768);
}

export function demoPlot(film:string,index:number){
  const preset=examples.find(item=>item.film===film);
  if(preset)return trace(preset.variants[index].tones,preset.window);
  if(film==='frequency-resolution')return 'M0 49H160M240 '+(index?19:49)+'H400';
  if(film==='shepard-scale'){
    return Array.from({length:24},(_,i)=>{
      const step=(index?24-i:i)%12;
      return 'M'+Math.round(i*400/24)+' '+(64-5*step)+'h13';
    }).join('');
  }
  const channels=film==='vocoder'?[speech(index)]:renderDemo(film,index);
  if(channels.length===2){
    return channels.map((ch,ear)=>Array.from({length:129},(_,i)=>
      (i?'L':'M')+Math.round(i*400/128)+' '+Math.round(18+ear*36-ch[fs/4+i]*195)
    ).join('')).join('');
  }
  const bins=film==='auditory-scene-analysis'?140:100;
  const values=outline(channels[0],bins);
  const peak=Math.max(...values);
  return values.map((v,i)=>{
    const h=Math.round(30*v/peak);
    return 'M'+Math.round((i+.5)*400/bins)+' '+(36-h)+'v'+(2*h);
  }).join('');
}
