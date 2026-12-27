import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {homeDemos,speechFile} from '../src/lib/home-demos.ts';
import {renderDemo,fs} from '../src/lib/demo-audio.ts';
import {demoPlot} from '../src/lib/demo-plot.ts';
import {rms} from '../src/lib/studio/core.ts';

const pair=film=>[0,1].map(i=>renderDemo(film,i)[0]);
test('Every home topic has a distinct A/B sound and a finite plot',()=>{
  assert.equal(new Set(homeDemos.map(d=>d.topic)).size,12);
  for(const demo of homeDemos){
    const {film}=demo;
    assert.equal(new Set(demo.labels).size,2);
    const tracks=demo.labels.map((_,i)=>{
      const path=demoPlot(film,i);
      assert.match(path,/^M/);
      assert.doesNotMatch(path,/NaN|Infinity/);
      if(film!=='vocoder')return renderDemo(film,i);
      const file=readFileSync('public/'+speechFile(i));
      assert.equal(file.readUInt32LE(24),fs);
      assert.equal(file.length,44+fs*6*2);
      return [Float32Array.from({length:fs*6},(_,n)=>.3*file.readInt16LE(44+2*n)/32768)];
    });
    assert.equal(tracks[0][0].length,tracks[1][0].length);
    assert.notDeepEqual(tracks[0][0],tracks[1][0],film);
    for(const channels of tracks){
      assert.equal(channels.length,film==='spatial-hearing'?2:1);
      for(const x of channels){
        assert.ok(x.length>=fs&&x.length<=fs*6&&rms(x)>.003,film);
        assert.ok(x.every(v=>Math.abs(v)<.18),film);
        assert.ok(Math.abs(x[0])<.001&&Math.abs(x.at(-1))<.001,film);
      }
    }
  }
});
test('Stereo comparison reverses exactly half a millisecond of delay without changing level',()=>{
  const [l,r]=renderDemo('spatial-hearing',0);
  const [otherL,otherR]=renderDemo('spatial-hearing',1);
  assert.deepEqual(l,otherR);
  assert.deepEqual(r,otherL);
  const delay=fs/2000;
  assert.ok(r.slice(delay).every((v,i)=>Math.abs(v-l[i])<1e-6));
  assert.ok(Math.abs(rms(l)-rms(r))<1e-6);
});
test('Only the second tone changes, from 500 to 510 Hz',()=>{
  const [a,b]=pair('frequency-resolution');
  // Both signed zeros represent silence in PCM.
  assert.ok(a.subarray(0,.9*fs).every((v,i)=>v===b[i]));
  const cycles=x=>x.slice(fs,fs*1.4).reduce((n,v,i,s)=>n+Number(v>0&&s[i-1]<=0),0);
  assert.ok(Math.abs(cycles(a)-200)<=1);
  assert.ok(Math.abs(cycles(b)-204)<=1);
});
test('A 30 ms silent gap leaves the same noise outside its ramps',()=>{
  const [a,b]=pair('gap-detection');
  assert.deepEqual(a.slice(0,.733*fs),b.slice(0,.733*fs));
  assert.ok(b.subarray(.735*fs,.765*fs).every(v=>v===0));
  assert.ok(rms(a.subarray(.735*fs,.765*fs))>.02);
  assert.deepEqual(a.slice(.767*fs),b.slice(.767*fs));
});
test('Filling a cut leaves the surrounding tone identical',()=>{
  const [a,b]=pair('auditory-illusion');
  assert.deepEqual(a.slice(0,.9*fs),b.slice(0,.9*fs));
  assert.deepEqual(a.slice(1.1*fs),b.slice(1.1*fs));
  assert.equal(rms(a.slice(.93*fs,1.07*fs)),0);
  assert.ok(rms(b.slice(.93*fs,1.07*fs))>.02);
});
test('The simulated room adds a decaying tail beyond the third knock',()=>{
  const [dry,wet]=pair('room-acoustics');
  assert.equal(rms(dry.slice(1.1*fs)),0);
  assert.ok(rms(wet.slice(1.1*fs,1.4*fs))>rms(wet.slice(1.8*fs,2.1*fs)));
});
test('Both Shepard sequences repeat after twelve steps and streaming doubles its pace',()=>{
  for(const samples of pair('shepard-scale')){
    // Evaluating local time after the 3 s offset introduces roundoff.
    assert.ok(samples.subarray(0,3*fs).every((v,i)=>Math.abs(v-samples[i+3*fs])<1e-8));
  }
  const [slow,fast]=pair('auditory-scene-analysis');
  const count=x=>{
    let n=0;
    for(let i=0;i<x.length;i+=fs/10)if(rms(x.subarray(i,i+fs/10))>.01)n++;
    return n;
  };
  assert.equal(count(slow),21);
  assert.equal(count(fast),42);
});
test('Only the masked version has a noise floor between the two beeps',()=>{
  const [a,b]=pair('masking');
  assert.ok(rms(a.slice(.4*fs,.6*fs))>.006);
  assert.ok(rms(a.slice(1.3*fs,1.5*fs))>.006);
  assert.equal(rms(a.slice(.7*fs,1.2*fs)),0);
  assert.ok(rms(b.slice(.7*fs,1.2*fs))>.02);
});
