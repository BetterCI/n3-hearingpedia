import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare, rank} from '../src/lib/resource-search.ts';
import {examples,signal,trace} from '../src/lib/daily-sounds.ts';

const demo=[
  ['耳声发射','词条',['OAE']],['耳朵也会发出声音','短片',['OAE','耳声发射']],
  ['虚拟耳声发射检查室','实验',['OAE']],['OAE 频点','实验',['DPOAE']],
  ['线性代数','课程',['linear algebra']],
].map(([title,type,terms])=>prepare({title,type,terms,summary:'',domains:[type==='课程'?'math':'ear']}));
test('Normalizes abbreviations, case, punctuation and full-width text',()=>{
  assert.equal(rank(demo,'ｏａｅ').length,4);
  assert.equal(rank(demo,'Linear-Algebra')[0].title,'线性代数');
  assert.equal(rank(demo,'linear algebra','ear').length,0);
  assert.equal(rank(demo,'耳声发射')[0].title,'耳声发射');
  assert.equal(rank(demo,'消失的词').length,0);
});
test('A related lab and film remain discoverable among multiple matches',()=>{
  const rows=rank(demo,'OAE');
  assert.equal(new Set(rows.slice(0,3).map(r=>r.type)).size,3);
  assert.equal(rows.length,new Set(rows).size);
});
for(const item of examples)test('Daily listening pair · '+item.film,()=>{
  for(const {tones} of item.variants) {
    const wave=signal(tones);
    const samples=Array.from({length:48000},(_,i)=>.05*wave(i/48000));
    assert.ok(samples.every(s=>Math.abs(s)<.15));
    const rms=Math.sqrt(samples.reduce((s,v)=>s+v*v,0)/samples.length);
    assert.ok(Math.abs(rms-.05/Math.SQRT2)<1e-6);
    assert.doesNotMatch(trace(tones,item.window),/NaN|Infinity/);
  }
});
