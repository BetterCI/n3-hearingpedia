import { createFigureViewer } from './figure-viewer';
import { directoryMatch, normalizeTerms } from '../lib/directory-search';

function regularClick(e: MouseEvent) {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.defaultPrevented;
}

export function setupReading() {
  const article = document.querySelector<HTMLElement>('.reading-layout article');
  if (!article) return;
  const bibliography = article.querySelector<HTMLElement>('.references')!;
  const rows = Array.from(bibliography.querySelectorAll<HTMLLIElement>('.reference-list li'));
  const field = bibliography.querySelector('input')!;
  const count = bibliography.querySelector<HTMLElement>('#reference-count')!;
  const empty = bibliography.querySelector<HTMLElement>('#no-references')!;
  const terms = rows.map(row => normalizeTerms(Array.from(row.children, part => part.textContent).join(' ')));
  function filter() {
    let matches = 0;
    rows.forEach((row,i)=>{
      row.hidden = !directoryMatch(terms[i], field.value);
      if (!row.hidden) matches++;
    });
    count.textContent = field.value.trim() ? matches+' / '+rows.length+' 项' : rows.length+' 项';
    empty.hidden = matches !== 0;
  }
  function clear() {
    field.value = '';
    filter();
  }
  bibliography.querySelector<HTMLElement>('#reference-tools')!.hidden = false;
  field.oninput = filter;
  empty.querySelector('button')!.onclick = () => {clear(); field.focus();};
  // Direct fragment visits and the browser's back/forward buttons must still expose the target.
  window.addEventListener('pageshow', filter);
  window.addEventListener('hashchange', () => {
    if (!location.hash.startsWith('#ref-')) return;
    const target = document.getElementById(location.hash.slice(1));
    if (target?.hidden && bibliography.contains(target)) {
      clear();
      target.scrollIntoView();
    }
  });
  if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
  for (const dialog of document.querySelectorAll<HTMLDialogElement>('#source-view')) {
    dialog.querySelectorAll<HTMLButtonElement>('[data-dismiss]').forEach(btn=>btn.onclick=()=>dialog.close());
    dialog.onclick = e => {
      if (e.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
    };
  }
  const source = document.querySelector<HTMLDialogElement>('#source-view')!;
  const full = source.querySelector<HTMLAnchorElement>('.full-source')!;
  const preview = source.querySelector<HTMLElement>('.source-preview')!;
  for (const link of article.querySelectorAll<HTMLAnchorElement>('.wiki-prose a[href^="#ref-"]')) {
    const row = document.getElementById(link.hash.slice(1));
    if (!row || !bibliography.contains(row)) continue;
    link.setAttribute('aria-haspopup','dialog');
    link.setAttribute('aria-label','预览参考文献 '+row.dataset.number);
    link.title = row.querySelector('.reference-title')!.textContent!.replace(/\s*↗$/,'');
    link.addEventListener('click', e => {
      if (!regularClick(e)) return;
      e.preventDefault();
      source.querySelector('h2')!.textContent = '参考文献 '+row.dataset.number;
      preview.replaceChildren(...Array.from(row.children, item => item.cloneNode(true)));
      full.setAttribute('href',link.hash);
      full.onclick = () => {if (row.hidden) clear(); source.close();};
      source.showModal();
      preview.scrollTop = 0;
    });
  }
  setupFigures(article);
}

function setupFigures(article: HTMLElement) {
  const figures: HTMLImageElement[] = [];
  const show=createFigureViewer(()=>figures.length,i=>{
    const selected = figures[i];
    const description = selected.closest('figure')?.querySelector('figcaption')?.cloneNode(true) as HTMLElement | undefined;
    description?.querySelectorAll('a[href^="#ref-"], .expand-figure').forEach(el=>el.remove());
    // Preserve inline math markup so KaTeX's accessible and visual versions
    // are not concatenated as multiple copies of the formula.
    const content=document.createDocumentFragment();
    if(description?.textContent?.trim()){
      description.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
      content.append(...description.childNodes);
    }else content.append(selected.alt);
    return {src:selected.src,alt:selected.alt,description:content};
  });
  // An infobox can repeat a diagram from the article. Keep the original figure order and caption.
  const images = [
    ...article.querySelectorAll<HTMLImageElement>('.wiki-prose img'),
    ...article.querySelectorAll<HTMLImageElement>('.infobox-figure img'),
  ];
  for (const img of images) {
    let link = img.closest('a');
    if (!img.getAttribute('src') || (link && link.href !== img.src)) continue;
    if (!link) {
      link = document.createElement('a');
      link.href = img.src;
      img.replaceWith(link);
      link.append(img);
    }
    const existing = figures.findIndex(figure => figure.src === img.src);
    const i = existing === -1 ? figures.push(img)-1 : existing;
    link.classList.add('figure-open');
    link.setAttribute('aria-label','放大查看插图 '+(i+1)+'，'+img.alt);
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click',e=>{
      if (!regularClick(e)) return;
      e.preventDefault();
      show(i);
    });
    const note = img.closest('figure')?.querySelector('figcaption');
    if (note && !note.querySelector('.expand-figure')) {
      const expand = document.createElement('button');
      expand.type = 'button';
      expand.className = 'expand-figure';
      expand.textContent = '放大查看';
      expand.onclick = () => show(i);
      note.prepend(expand);
    }
  }
}
