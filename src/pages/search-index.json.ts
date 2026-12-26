import type { APIRoute } from 'astro';
import { searchCatalog } from '../lib/search-catalog';

export const GET: APIRoute = async () => Response.json(await searchCatalog());
