import { highlightedParts } from '../lib/resource-search';

export function highlight(node:HTMLElement,text:string,query:string){
  for(const part of highlightedParts(text,query)){
    if(!part.match) node.append(part.text);
    else {
      const mark=document.createElement('mark');
      mark.textContent=part.text;
      node.append(mark);
    }
  }
}
