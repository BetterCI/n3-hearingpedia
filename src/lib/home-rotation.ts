// Each tab has its own shuffle bag. Slugs keep the history valid when a
// build adds, removes or reorders cards. No audio or browsing data is sent.
type History = {seen:string[]; last:string[]};
export function drawGroup(ids:readonly string[],count:number,history:History={seen:[],last:[]},random=Math.random){
  const pool=[...new Set(ids)];
  const seen=new Set(history.seen.filter(id=>pool.includes(id)));
  const last:string[]=[];
  while(last.length<Math.min(count,pool.length)){
    if(seen.size===pool.length)seen.clear();
    const left=pool.filter(id=>!seen.has(id)&&!last.includes(id));
    const fresh=left.filter(id=>!history.last.includes(id));
    const options=fresh.length?fresh:left;
    const id=options[Math.floor(random()*options.length)];
    last.push(id);
    seen.add(id);
  }
  return {seen:[...seen],last};
}

export function rotation(key:string,ids:string[],count:number){
  let history:History={seen:[],last:[]};
  try{
    const saved=JSON.parse(sessionStorage.getItem(key)||'null');
    if(Array.isArray(saved?.seen)&&Array.isArray(saved?.last))history=saved;
  }catch{ /* Storage can be disabled. Keep an in-memory bag for this page. */ }
  function save(){
    try{sessionStorage.setItem(key,JSON.stringify(history))}catch{ /* Optional. */ }
  }
  return {
    next(){
      history=drawGroup(ids,count,history);
      save();
      return history.last;
    }
  };
}
