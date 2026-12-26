export interface Resource {
  title: string;
  type: string;
  summary: string;
  terms: string[];
  href: string;
  domains: string[];
  area?: string;
  english?: string;
  primary?: string[];
  links?: {label: string; href: string}[];
}
export function normalize(value: string) {
  return value.normalize('NFKC').toLowerCase().replace(/([a-z])\./g,'$1').replace(/[\s·_‐–—-]+/g,'');
}

export function queryMatcher(input: string) {
  const parts=input.normalize('NFKC').split(/[\s,、]+/).map(normalize).filter(Boolean);
  const q=parts.join('');
  return {
    q,
    matches(fields: string[]) {
      if (!q) return !input.trim();
      const contains=(part:string)=>fields.some(f=>f.includes(part));
      return contains(q) || (parts.length>1 && parts.every(contains));
    }
  };
}

export function prepare(row: Resource) {
  return {row, title:normalize(row.title), terms:row.terms.map(normalize), primary:row.primary?.map(normalize), summary:normalize(row.summary)};
}

// Keep matched names first, then surface different ways of exploring a subject.
export function rank(items: ReturnType<typeof prepare>[], input: string, domain='') {
  const {q,matches}=queryMatcher(input);
  const scored=items.flatMap(({row,title,terms,primary,summary})=>{
    if(domain&&!row.domains.includes(domain))return [];
    if(!matches([title,...terms,summary]))return [];
    const article=['词条','课程','人物'].includes(row.type);
    const score=!q||title===q?0:terms.includes(q)&&article?1:title.startsWith(q)?1.5:primary?.includes(q)?1.75:terms.includes(q)?2:title.includes(q)?3:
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

// Return only meaningful matching text; rendering always uses text nodes.
export function highlightedParts(text:string, input:string) {
  const words=input.normalize('NFKC').trim().split(/[\s,、]+/).filter(Boolean);
  if (!words.length) return [{text,match:false}];
  const needles=words.map(w=>w.toLowerCase()).sort((a,b)=>b.length-a.length);
  const value=text.toLowerCase();
  const parts:{text:string; match:boolean}[]=[];
  let start=0;
  for (let i=0;i<text.length;) {
    const word=needles.find(w=>value.startsWith(w,i));
    if (!word) { i++;continue }
    if (i>start) parts.push({text:text.slice(start,i),match:false});
    start=i+word.length;
    parts.push({text:text.slice(i,start),match:true});
    i=start;
  }
  if (start<text.length) parts.push({text:text.slice(start),match:false});
  return parts;
}
