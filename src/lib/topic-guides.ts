import { comparisons } from '../data/comparisons';
import { labCatalog } from '../data/lab-catalog';
import { topicGroups, topics } from '../data/topics';
import { lessonFor } from './film-lessons';

export const topicGuides=topics.map(topic=>{
  const group=topicGroups.find(group=>group.id===topic.group)!;
  const film=lessonFor(topic.film);
  const labs=topic.labs.map(id=>{
    const lab=labCatalog.find(l=>l.id===id);
    if(!lab)throw new Error('Unknown topic experiment: '+id);
    return lab;
  });
  const comparison=comparisons.find(c=>c.id===topic.comparison);
  if(topic.comparison&&!comparison)throw new Error('Unknown topic comparison: '+topic.comparison);
  const keywords=[topic.id,film.title,...labs.map(lab=>lab.title),...topic.steps.map(([,text])=>text)];
  return {topic,group,film,labs,comparison,keywords};
});
