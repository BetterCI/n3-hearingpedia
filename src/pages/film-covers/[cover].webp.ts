import sharp from 'sharp';
import type {APIRoute} from 'astro';
import {filmCatalog} from '../../data/film-catalog';
import {coverWidths} from '../../lib/film-covers';

// Covers sit alongside the video in public/. Generate only the card sizes at
// build time, without changing the full-resolution artwork or the media URLs.
export function getStaticPaths(){
  return filmCatalog.flatMap(({slug})=>coverWidths.map(width=>({
    params:{cover:slug+'-'+width},props:{slug,width}
  })));
}
export const GET:APIRoute=async({props})=>{
  const {slug,width}=props;
  const src='public/video/'+slug+'/cover.jpg';
  const data=await sharp(src).resize({width,withoutEnlargement:true}).webp({quality:84}).toBuffer();
  return new Response(new Uint8Array(data),{headers:{'Content-Type':'image/webp'}});
};
