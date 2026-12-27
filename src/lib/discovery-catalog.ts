import type {CollectionEntry} from 'astro:content';
import {asset,url} from './paths';

const decodeAttribute = (value: string) => value.replace(/&(?:amp|quot|apos|lt|gt);/g, entity =>
  ({ '&amp;': '&', '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>' }[entity] || entity));
export function discoveryCatalog(concepts:CollectionEntry<'concepts'>[]){
  return concepts.filter(concept => concept.data.depth === 'in-depth').map(concept => {
    // Use the article's actual figures so later article updates join the pool automatically.
    const figures = [...(concept.body || '').matchAll(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi)].flatMap(match => {
      const image = match[0].match(/<img\b[^>]*>/i)?.[0];
      const src = image?.match(/\bsrc=(["'])(.*?)\1/i)?.[2];
      const alt = image?.match(/\balt=(["'])(.*?)\1/i)?.[2];
      if (!src || !alt || !src.startsWith('/n3-hearingpedia/figures/')) return [];
      return [{ src: asset(src.slice('/n3-hearingpedia/'.length)), alt: decodeAttribute(alt) }];
    });
    const illustration = concept.data.illustration;
    if (!figures.length && illustration) figures.push({ src: asset(illustration.src), alt: illustration.alt });
    return { title: concept.data.title, href: url(`concepts/${concept.data.slug}`), summary: concept.data.summary, figures };
  }).filter(concept => concept.figures.length > 0);
}
