import {getCollection} from 'astro:content';
import type {APIRoute} from 'astro';
import {figureCatalog} from '../lib/figure-catalog';

export const GET:APIRoute=async()=>Response.json(await figureCatalog(await getCollection('concepts')));
