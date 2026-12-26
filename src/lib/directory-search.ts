export function normalizeTerms(text: string) {
  return text.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function directoryMatch(terms: string, query: string) {
  return normalizeTerms(query).split(' ').every(word => terms.includes(word));
}

// Restrict numeric queries to one episode. Other queries may combine multiple terms.
export function filmMatch(terms: string, episode: number, query: string) {
  const text = normalizeTerms(query);
  const number = text.match(/^(?:第|#)?\s*(\d+)\s*期?$/);
  return number ? episode === Number(number[1]) : directoryMatch(terms, text);
}
