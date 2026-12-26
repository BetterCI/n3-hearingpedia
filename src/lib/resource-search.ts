export interface Resource {
  title: string;
  type: string;
  summary: string;
  terms: string[];
  href: string;
  domains: string[];
}
export function normalize(value: string) {
  return value.normalize('NFKC').toLowerCase().replace(/[\s·_‐–—-]+/g,'');
}
export function prepare(row: Resource) {
  return { row, title:normalize(row.title), terms:row.terms.map(normalize), summary:normalize(row.summary) };
}

// Exact titles and aliases precede associated topics. Let one result of each
// matching type appear early, even for concepts with many related labs.
export function rank(items: ReturnType<typeof prepare>[], input: string, domain='') {
  const parts=input.trim().split(/\s+/).map(normalize).filter(Boolean);
  const q=normalize(input);
  const scored=items.flatMap(({row,title,terms,summary})=>{
    if(domain&&!row.domains.includes(domain))return [];
    const fields=[title,...terms,summary];
    const match=(s:string)=>fields.some(f=>f.includes(s));
    if(!match(q)&&!parts.every(match))return [];
    const score=title===q?0:terms.includes(q)&&row.type==='词条'?1:title.startsWith(q)?1.5:terms.includes(q)?2:title.includes(q)?3:
      terms.some(t=>t.includes(q))?4:5;
    return [{row,score}];
  }).sort((a,b)=>a.score-b.score);
  const seen=new Set<string>();
  const head:Resource[]=[],rest:Resource[]=[];
  for(const {row,score} of scored){
    if(q&&score<5&&!seen.has(row.type)){seen.add(row.type);head.push(row)}
    else rest.push(row);
  }
  return head.concat(rest);
}
