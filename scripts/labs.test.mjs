import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { ciRound, ciWindow, compression, foldedFrequency, spectrum } from '../src/lib/device-labs.ts';
import { binaural, ears, periodicity, complexTone, streaming } from '../src/lib/listening-labs.ts';
import { amplitude, bandAt, channelEdges, noiseFraction, rmsScale, roex } from '../src/lib/lab-signals.ts';

test('notched-noise power matches numerical integration across the actual noise bands', () => {
  for (const p of [15,30,60]) {
    assert.equal(roex(0,p),1);
    assert.equal(roex(-100,p),roex(100,p));
    const integral = halfWidth => {
      let sum = 0;
      for (let i = halfWidth*100; i < 50000; i++) sum += roex((i+.5)/100,p);
      return sum;
    };
    const total = integral(0);
    let previous = Infinity;
    for (const width of [0,20,120,250]) {
      const ratio = noiseFraction(width,p);
      assert.ok(ratio < previous && ratio > 0 && ratio <= 1);
      assert.ok(Math.abs(ratio - integral(width)/total) < 1e-7);
      previous = ratio;
    }
  }
});

test('AM has the displayed peak and valley and preserves steady-state RMS', () => {
  for (const depth of [0,.6,1]) {
    for (const rate of [1,5,40,50]) {
      assert.equal(amplitude(0,rate,depth),1+depth);
      assert.equal(amplitude(.5/rate,rate,depth),1-depth);
      let power = 0;
      for(let i=0;i<16000;i++) {
        const t = i/16000;
        power += (rmsScale(depth) * amplitude(t,rate,depth) * Math.cos(2*Math.PI*1000*t))**2;
      }
      assert.ok(Math.abs(power/16000 - .5) < 1e-10);
    }
  }
});

test('logarithmic channels span the entire reference band including endpoints', () => {
  for (const count of [4,8,16]) {
    const edges = channelEdges(count);
    assert.equal(edges.length,count+1);
    assert.equal(edges[0],200);
    assert.equal(edges.at(-1),7000);
    assert.equal(bandAt(edges,7000),count-1);
    for (let i=0; i<count; i++) {
      assert.equal(bandAt(edges,edges[i]),i);
      assert.ok(Math.abs(edges[i+1]/edges[i] - 35**(1/count)) < 1e-12);
    }
  }
});

test('CIS and ACE share the same envelopes and schedule by place, including ties', () => {
  const bytes=readFileSync(new URL('../public/data/ci-envelopes.f32',import.meta.url));
  const env=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
  assert.equal(env.length,(ciWindow+4800)*8);
  assert.ok(env.every(v=>v>=0 && Number.isFinite(v)));
  const demo=ciRound(env.subarray(47*8,48*8),4);
  assert.deepEqual(demo.selected,[1,6,4,3]);
  assert.deepEqual(demo.events.map(e=>e.ch),[1,3,4,6]);
  assert.deepEqual(demo.events.map(e=>e.startUs),[0,58,116,174]);
  const blank=ciRound(new Float32Array(8),3);
  assert.deepEqual(blank.selected,[0,1,2]);
  assert.ok(blank.events.every(e=>e.amplitude===0));
  for (let i=0;i<env.length;i+=8) {
    const round=env.subarray(i,i+8);
    const cis=ciRound(round,8).events;
    assert.equal(cis.length,8);
    for (const {ch,amplitude} of ciRound(round,4).events) {
      assert.equal(amplitude,cis[ch].amplitude);
      assert.ok(amplitude>=0 && amplitude<=1);
    }
  }
});

test('gain time constants independently control recovery after the 50–80–50 dB step', () => {
  assert.equal(compression(180,2,5,50).output,80);
  assert.equal(compression(200,2,5,50).output,110);
  assert.equal(compression(200,2,5,50).target,95);
  assert.equal(compression(600,2,5,50).output,65);
  for (const release of [50,500]){
    assert.ok(Math.abs(compression(600+release,2,5,release).gain-(30-15/Math.E))<1e-10);
  }
  assert.equal(compression(400,1,5,500).gain,30);
});

test('calibrated one-sided amplitude, aliasing and padded vs. observed bins', () => {
  for (const hann of [true,false]) {
    const regular=spectrum([1000],128,1,hann);
    const folded=spectrum([7000],128,8,hann);
    assert.equal(foldedFrequency(7000),1000);
    assert.ok(Math.abs(regular[16]-1)<1e-12);
    assert.ok(regular.every((v,i)=>Math.abs(v-folded[i*8])<1e-12));
  }
  function peaks(size,padding){
    const bins=spectrum([1000,1040],size,padding,true);
    return bins.filter((v,i)=>v>.5 && v>bins[i-1] && v>bins[i+1]).length;
  }
  assert.equal(peaks(128,8),1);
  assert.equal(peaks(1024,1),2);
});

test('ear cues follow the articles’ sign conventions at constant total power', () => {
  for(const db of [-12,0,6]){
    const [l,r]=ears(400,db);
    assert.ok(Math.abs(l.gain**2+r.gain**2-1)<1e-12);
    assert.ok(Math.abs(20*Math.log10(l.gain/r.gain)-db)<1e-12);
    assert.ok(Math.abs(r.delay-l.delay-.0004)<1e-12);
  }
  const [left,right]=binaural(-400,0,500).channels;
  assert.equal(Math.abs(left(.0002)),0);
  assert.ok(right(.0002)>0);
});

test('harmonic subsets differ in periodicity even with identical lowest lines', () => {
  for (const [partials,k] of [[[2,3,4,5,6,7,8],1],[[2,4,6,8],2],[[5],5]]) {
    assert.equal(periodicity(partials),k);
    const [sample]=complexTone(200,partials).channels;
    assert.ok(Math.abs(sample(.1003)-sample(.1003+1/(200*k)))<1e-12);
  }
});

test('ABA sequence uses a fixed tone duration, a silent fourth beat and a variable gap', () => {
  const {a,b,step,signal}=streaming(12,90);
  assert.equal(b,2*a);
  assert.equal(signal.period,4*step);
  const [sample]=signal.channels;
  assert.ok(Math.abs(sample(.0103)-sample(2*step+.0103))<1e-12);
  assert.notEqual(sample(.0103),sample(step+.0103));
  assert.equal(sample(.07),0);
  assert.equal(sample(3*step+.01),0);
});
