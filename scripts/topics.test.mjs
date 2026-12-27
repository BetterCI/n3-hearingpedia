import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {topicGroups,topics} from '../src/data/topics.ts';
import {filmCatalog} from '../src/data/film-catalog.ts';
import {comparisons} from '../src/data/comparisons.ts';
import {normalize,queryMatcher} from '../src/lib/resource-search.ts';

test('The topic directory preserves bookmarked research topics and unique anchors',()=>{
  const ids=new Set(topics.map(topic=>topic.id));
  assert.equal(ids.size,topics.length);
  assert.ok(ids.size>=12);
  for(const id of ['mandarin-basics','frequency-analysis','pitch-coding','sparse-speech',
    'mandarin-perception','binaural-hearing','remote-screening'])assert.ok(ids.has(id),id);
  for(const group of topicGroups)assert.ok(topics.some(t=>t.group===group.id),group.title);
});
for(const topic of topics)test('Guided reading, film and experiments · '+topic.title,()=>{
  assert.ok(topicGroups.some(g=>g.id===topic.group));
  assert.ok(topic.question.endsWith('？')&&topic.reflect.endsWith('？')&&topic.task);
  assert.ok(topic.steps.length>=3);
  assert.equal(new Set(topic.steps.map(([slug])=>slug)).size,topic.steps.length);
  for(const [slug,text] of topic.steps){
    assert.ok(existsSync('src/content/concepts/'+slug+'.md'),slug);
    assert.ok(text.trim().length>5,slug);
  }
  assert.ok(filmCatalog.some(f=>f.slug===topic.film));
  assert.equal(new Set(topic.labs).size,2);
  if(topic.comparison)assert.ok(comparisons.some(pair=>pair.id===topic.comparison));
});
test('Multiple research terms can match separate topic fields',()=>{
  const find=query=>topics.filter(t=>queryMatcher(query).matches(
    [t.title,t.question,t.note,t.id,...t.steps.flat()].map(normalize)
  )).map(t=>t.id);
  assert.deepEqual(find('普通话 声母'),['mandarin-perception','mandarin-basics']);
  assert.deepEqual(find('普通话 送气'),['mandarin-basics']);
  assert.deepEqual(find('脑电 听觉注意'),['attention-decoding']);
  assert.deepEqual(find('Signal Detection'),['signal-detection']);
  assert.deepEqual(find('不存在的专题关键词'),[]);
});
