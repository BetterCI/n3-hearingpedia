import type {APIRoute} from 'astro';
import {getCollection} from 'astro:content';
import {isInDepthConcept} from '../data/knowledge';
import {discoveryCatalog} from '../lib/discovery-catalog';

export const GET:APIRoute=async()=>{
  const entries=(await getCollection('concepts')).filter(isInDepthConcept).sort((a,b)=>a.data.order-b.data.order);
  return Response.json(discoveryCatalog(entries));
};
