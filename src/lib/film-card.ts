import {cardCover,coverWidths} from './film-covers.ts';

export type FilmPick={
  slug:string; episode:number; seconds:number; topic:string;
  title:string; watch:string; practice:string; lab?:string;
};

// Shared by the static directory and the shuffled home page. Keep the full
// lessons, lab presets and film metadata out of the browser bundle.
export function filmCard(item:FilmPick,base:string){
  const episode='第 '+String(item.episode).padStart(2,'0')+' 期';
  return {
    episode,
    label:episode+' '+item.topic+' '+item.title,
    sources:coverWidths.map(width=>base+cardCover(item.slug,width)+' '+width+'w').join(', '),
    cover:base+'video/'+item.slug+'/cover.jpg',
    duration:Math.floor(item.seconds/60)+':'+String(item.seconds%60).padStart(2,'0'),
    time:'PT'+item.seconds+'S',
    action:item.lab?'实验 · '+item.lab:'看观察题',
    icon:item.lab?'M2 12H5L8 4L12 20L16 8L19 12H22':'M3 4Q8 3 12 6Q16 3 21 4V19Q16 18 12 21Q8 18 3 19ZM12 6V21'
  };
}
