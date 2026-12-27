// Retain the original poster for the player and for browsers without WebP.
export const coverWidths=[480,800,1152] as const;
export function cardCover(slug:string,width:number){
  return 'film-covers/'+slug+'-'+width+'.webp';
}
