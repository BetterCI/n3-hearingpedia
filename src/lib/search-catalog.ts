import {reviewNotice} from '../data/history/notice';
import { works } from '../museum/invisible-data';
import { speechLabels } from '../museum/speech-data';
import { collection } from '../museum/catalog';
import { getCollection } from 'astro:content';
import { url } from '../lib/paths';
import { worlds, scenes, models } from '../worlds/catalog';
import { modelGroups } from '../data/computational-models';
import { lessons } from '../lib/film-lessons';
import { labCatalog } from '../data/lab-catalog';
import { introductoryPaths, fullLearningPaths } from '../data/paths';
import { comparisons, comparisonTerms } from '../data/comparisons';
import { topicGuides } from './topic-guides';
import type { Resource } from '../lib/resource-search';

export async function searchCatalog() {
  const concepts=(await getCollection('concepts')).map(c=>c.data).sort((a,b)=>a.order-b.order);
  const bySlug=new Map(concepts.map(c=>[c.slug,c]));
  function related(slugs:readonly string[]){
    const data=[...new Set(slugs)].map(s=>bySlug.get(s)!);
    return {
      terms:data.flatMap(c=>[c.title,c.english,c.slug,...c.aliases]),
      domains:[...new Set(data.flatMap(c=>c.categories))],
    };
  }
  const resources:Resource[]=[];
  for(const c of concepts){
    const associated=lessons.filter(f=>f.concept===c.slug);
    const links=associated.map(f=>({label:associated.length>1?'短片 · '+f.title:'看短片',href:f.watch}));
    const labs=new Set<string>();
    for(const film of associated){
      if(!film.lab || !film.labUrl || labs.has(film.lab.id))continue;
      labs.add(film.lab.id);
      links.push({label:associated.length>1?film.lab.title:'做实验',href:film.labUrl});
    }
    const media=associated.flatMap(f=>[f.title,...(f.lab?[f.lab.title]:[])]);
    resources.push({title:c.title,type:c.kind==='course'?'课程':c.kind==='person'?'人物':'词条',
      terms:[...new Set([c.english,c.slug,...c.aliases,...c.tags,...media])],summary:c.summary,
      area:c.kind==='course'?undefined:c.knowledge_area,
      links,english:c.english,
      domains:c.categories,href:url('concepts/'+c.slug)});
  }
  for(const f of lessons){
    const context=related([f.concept]);
    resources.push({title:f.title,type:'短片',summary:bySlug.get(f.concept)!.title+' · '+f.task,
      ...context,terms:[...context.terms,...f.keywords,f.slug,'第'+f.episode+'期',f.lab?.title||''],href:f.watch,
      links:[{label:'读原理',href:f.read},f.labUrl?{label:'做实验',href:f.labUrl}:{label:'观察题',href:f.observe}]});
  }
  for(const l of labCatalog){
    const associated=lessons.filter(f=>f.lab?.id===l.id);
    const context=related([...l.readings.map(r=>r.slug),...associated.map(f=>f.concept)]);
    resources.push({title:l.title,type:'实验',summary:l.kind+' · '+l.question,...context,
      primary:related(associated.map(f=>f.concept)).terms,
      terms:[l.id,l.extra||'',...context.terms,...associated.map(f=>f.title)],href:url('lab/'+l.id)});
  }
  for(const group of modelGroups)for(const m of group.models){
    const context=related(m.slugs);
    resources.push({title:m.name,type:'模型',summary:group.title+' · '+m.purpose,...context,
      terms:[m.id,m.input,m.output,...context.terms],href:url('models')+'#model-'+m.id});
  }
  for(const p of [...introductoryPaths,...fullLearningPaths]){
    const context=related('steps' in p?p.steps.map(s=>s.slug):p.slugs);
    resources.push({title:p.title,type:'路线',summary:p.description,...context,terms:[p.english,...context.terms],href:url('learn')+'#'+p.id});
  }
  for(const {topic,group,film,labs,keywords} of topicGuides){
    const context=related(topic.steps.map(([slug])=>slug));
    resources.push({title:topic.title,type:'专题',summary:topic.question+' '+topic.note,
      terms:[...new Set([...context.terms,group.title,...keywords])],domains:context.domains,
      href:url('topics')+'#'+topic.id,
      links:[{label:'看短片',href:film.watch},{label:'做实验',href:url('lab/'+labs[0].id)}]});
  }
  for(const pair of comparisons){
    const {left,right}=pair;
    const context=related([left.slug,right.slug]);
    resources.push({title:pair.title,type:'对比',summary:pair.question,...context,
      terms:[...context.terms,...comparisonTerms(pair)],
      href:url('compare')+'#'+pair.id});
  }
  resources.push({type:'展品',title:'听觉科学史博物馆',english:'Museum of Hearing History',summary:reviewNotice[0]+' 探访历史展厅，操作仪器与经典实验。',terms:['历史','时间长廊','仪器工坊','三维模型','经典实验','history'],domains:[],href:url('history')});
  resources.push({type:'展品',title:'听觉错觉博物馆',summary:'你听到的世界，究竟有多少是大脑创造的？',terms:['museum','auditory illusions','听觉幻觉'],domains:[],href:url('museum')});
  resources.push({type:'展品',title:'语音冗余 · 六种声音对照',english:'Speech redundancy',
    summary:'试听普通话和英语原声，切换正弦波、原子、马赛克、声码、间断和局部倒放语音。',
    terms:['语音冗余性','声音处理','声码器','noise vocoded speech',...Object.values(speechLabels).flatMap(x=>x.name)],domains:[],href:url('museum/speech')});
  resources.push({type:'展品',title:'听见看不见的世界 · 声音特展',english:'Hearing the invisible',summary:'十件声音作品，探索语音冗余、声音纹理与听觉世界的重建。',terms:['Josh McDermott','MIT','听觉场景分析','sound textures'],domains:[],href:url('museum/invisible')});
  for(const w of works)resources.push({type:'展品',title:w.name[0],english:w.name[1],summary:w.ask[0],
    terms:['声音特展','Josh McDermott',w.key,...w.name,w.cite,...w.sounds.flatMap(s=>s.slice(1))],domains:bySlug.get(w.concept)!.categories,href:url('museum/invisible/'+w.key)});
  for(const e of collection)resources.push({type:'展品',title:e.title[0]+' · '+e.name[0],english:e.name[1],
    summary:e.ask[0],terms:['博物馆',e.id,...e.title,...e.name],domains:bySlug.get(e.concept)!.categories,href:url('museum/'+e.id)});
  resources.push({type:'世界',title:'听觉世界模拟器',english:'n³ Hearing Worlds',terms:['Hearing Worlds','平行听觉世界','设计一双耳朵',...scenes.flatMap(s=>s.name),...Object.values(models).flat()],summary:'同一个世界，千万种听法。',domains:[],href:url('worlds')});
  for(const w of worlds)resources.push({type:'世界',title:w.name[0],english:w.name[1],...related(w.concepts),summary:w.question[0],href:url('worlds/'+w.id)});
  return resources;
}
