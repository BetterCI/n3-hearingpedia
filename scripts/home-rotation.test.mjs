import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawGroup,rotation} from '../src/lib/home-rotation.ts';
import {filmCard} from '../src/lib/film-card.ts';
import {filmCatalog,filmSeconds} from '../src/data/film-catalog.ts';
import {homeDemos} from '../src/lib/home-demos.ts';

test('Every demo appears once per cycle, even at the cycle boundary',()=>{
  const ids=homeDemos.map(example=>example.film);
  assert.equal(new Set(ids).size,12);
  let previous;
  for(let cycle=0;cycle<4;cycle++){
    const topics=[];
    for(const _ of ids){
      const result=drawGroup(ids,1,previous,()=>0.99);
      assert.notEqual(result.last[0],previous?.last[0]);
      topics.push(...result.last);
      previous=result;
    }
    assert.deepEqual(new Set(topics),new Set(ids));
  }
});
test('Three different recommendations, full catalog coverage, no immediate repeats',()=>{
  const ids=filmCatalog.map(f=>f.slug);
  let state;
  const used=[];
  for(let page=0;page<Math.ceil(ids.length/3)*3;page++){
    const next=drawGroup(ids,3,state,()=>page%2?0:0.999);
    assert.equal(new Set(next.last).size,3);
    assert.ok(!state||state.last.every(id=>!next.last.includes(id)));
    used.push(...next.last);
    state=next;
  }
  assert.equal(new Set(used.slice(0,ids.length)).size,ids.length);
});
test('New catalog, partial group and small pools cannot produce missing or duplicate cards',()=>{
  const ids=['a','b','c','d','e','f','g'];
  let state={seen:['gone','a','b','c','d','e','f'],last:['d','e','f']};
  const result=drawGroup(ids,3,state,()=>0);
  assert.deepEqual(result.last,['g','a','b']);
  for(let i=0;i<50;i++){
    const next=drawGroup(ids,3,state);
    assert.ok(next.last.every(id=>ids.includes(id)&&!state.last.includes(id)));
    assert.equal(new Set(next.last).size,3);
    state=next;
  }
  assert.deepEqual(drawGroup([],3).last,[]);
  assert.deepEqual(drawGroup(['a','a'],3).last,['a']);
});
test('Reloading preserves the shuffled cycle, with an in-memory fallback for blocked storage',()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  const data=new Map();
  const ids=['aa','bb','cc'];
  try{
    Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
      getItem:key=>data.get(key)||null,setItem:(k,v)=>data.set(k,v)
    }});
    const draws=ids.flatMap(()=>rotation('demos',ids,1).next());
    assert.deepEqual(new Set(draws),new Set(ids));
    data.set('demos','broken');
    assert.ok(ids.includes(rotation('demos',ids,1).next()[0]));
    Object.defineProperty(globalThis,'sessionStorage',{configurable:true,get:()=>{throw Error('Blocked')}});
    const local=rotation('demos',ids,1);
    assert.equal(new Set(ids.flatMap(()=>local.next())).size,ids.length);
  }finally{
    if(original)Object.defineProperty(globalThis,'sessionStorage',original);
    else delete globalThis.sessionStorage;
  }
});
test('Card metadata, accessible labels, artwork and follow-up text follow the selected film',()=>{
  for(const item of filmCatalog){
    const seconds=filmSeconds(item.slug);
    const card=filmCard({...item,seconds,topic:'主题'},'/base/');
    assert.ok(card.label.endsWith('主题 '+item.title));
    assert.equal(card.time,'PT'+seconds+'S');
    assert.equal(card.duration,seconds===120?'2:00':seconds===110?'1:50':'1:30');
    assert.equal(card.cover,'/base/video/'+item.slug+'/cover.jpg');
    for(const width of [480,800,1152])assert.ok(card.sources.includes('/base/film-covers/'+item.slug+'-'+width+'.webp '+width+'w'));
    assert.equal(card.action,'看观察题');
    assert.equal(filmCard({...item,lab:'音高',seconds},'/base/').action,'实验 · 音高');
  }
});
