// The same file name identifies the image in the catalog and in the rendered article.
// Keep existing figure IDs intact, including old bookmarks on the surrounding <figure>.
export const figureAnchor = src => 'illustration-' + src.split('/').pop().replace(/\.[^.]+$/, '');

export function remarkFigureAnchors() {
  return tree => {
    const visit = node => {
      if (node.type === 'html') {
        node.value = node.value.replace(/<img\b[^>]*>/gi, tag => {
          const src = tag.match(/\bsrc=["']([^"']+)["']/i)?.[1];
          if (!src || !/\/(?:figures|people)\/[\w./-]+$/.test(src) || /\sid=/.test(tag)) return tag;
          return tag.replace(/(\/?>)$/, ' id="' + figureAnchor(src) + '"$1');
        });
      }
      node.children?.forEach(visit);
    };
    visit(tree);
  };
}
