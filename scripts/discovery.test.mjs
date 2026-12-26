import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare, rank, highlightedParts, queryMatcher, normalize} from '../src/lib/resource-search.ts';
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

test('The knowledge directory and quick search agree on abbreviations and compound queries',()=>{
  for(const q of ['Ｏ．Ａ．Ｅ．','O.A.E.','oae','OAE，耳声','耳声 OAE']){
    assert.equal(rank(demo,q)[0].title,'耳声发射');
    assert.ok(queryMatcher(q).matches(['耳声发射','oae']));
  }
  assert.ok(queryMatcher('F₀').matches([normalize('F0')]));
  assert.ok(!queryMatcher('OAE 噪声').matches(['oae','声学']));
  assert.ok(!queryMatcher('---').matches(['oae']));
  assert.ok(queryMatcher('').matches(['oae']));
});
test('Search highlights are literal, preserve text, and prefer longer overlapping terms',()=>{
  const label='OAE [A+B] 声音 <b>声音</b>';
  const parts=highlightedParts(label,'oae [A+B] 声 声音');
  assert.equal(parts.map(p=>p.text).join(''),label);
  assert.deepEqual(parts.filter(p=>p.match).map(p=>p.text),['OAE','[A+B]','声音','声音']);
  assert.deepEqual(highlightedParts('A & B',''),[{text:'A & B',match:false}]);
});
