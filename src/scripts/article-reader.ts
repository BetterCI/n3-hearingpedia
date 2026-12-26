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
  for (const dialog of document.querySelectorAll<HTMLDialogElement>('.reading-dialog')) {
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
  const dialog = document.querySelector<HTMLDialogElement>('#figure-view')!;
  const stage = dialog.querySelector<HTMLElement>('.image-stage')!;
  const image = stage.querySelector('img')!;
  const label = dialog.querySelector('h2')!;
  const caption = dialog.querySelector<HTMLElement>('.image-description')!;
  const original = dialog.querySelector<HTMLAnchorElement>('.original')!;
  const button = (name: string) => dialog.querySelector<HTMLButtonElement>('[data-'+name+']')!;
  const fit = button('fit'), grow = button('grow'), shrink = button('shrink');
  const prev = button('older'), next = button('newer');
  const figures: HTMLImageElement[] = [];
  let active = 0;
  let scale = 1;
  function resize(zoom: number, center = false) {
    scale = Math.min(5, Math.max(1, zoom));
    fit.textContent = Math.round(scale*100)+'%';
    grow.disabled = scale >= 5;
    shrink.disabled = scale <= 1;
    stage.classList.toggle('zoomed',scale > 1);
    if (!image.naturalWidth || !dialog.open) return;
    const x = center ? .5 : (stage.scrollLeft+stage.clientWidth/2)/stage.scrollWidth;
    const y = center ? .5 : (stage.scrollTop+stage.clientHeight/2)/stage.scrollHeight;
    const factor = Math.min(stage.clientWidth/image.naturalWidth,stage.clientHeight/image.naturalHeight)*scale;
    image.style.width = image.naturalWidth*factor+'px';
    image.style.height = image.naturalHeight*factor+'px';
    stage.scrollLeft = stage.scrollWidth*x-stage.clientWidth/2;
    stage.scrollTop = stage.scrollHeight*y-stage.clientHeight/2;
  }
  function show(i: number) {
    if (!figures[i]) return;
    active = i;
    const selected = figures[i];
    const description = selected.closest('figure')?.querySelector('figcaption')?.cloneNode(true) as HTMLElement | undefined;
    description?.querySelectorAll('a[href^="#ref-"], .expand-figure').forEach(el=>el.remove());
    caption.textContent = description?.textContent?.trim() || selected.alt;
    caption.hidden = !caption.textContent;
    caption.scrollTop = 0;
    label.textContent = '插图 '+(i+1)+' / '+figures.length;
    prev.disabled = i===0;
    next.disabled = i===figures.length-1;
    original.href = selected.src;
    image.alt = selected.alt;
    image.src = selected.src;
    if (!dialog.open) dialog.showModal();
    resize(1,true);
  }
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
  if (!figures.length) return;
  image.onload = () => resize(scale,true);
  new ResizeObserver(()=>resize(scale)).observe(stage);
  prev.onclick = () => show(active-1);
  next.onclick = () => show(active+1);
  grow.onclick = () => resize(scale+.5);
  shrink.onclick = () => resize(scale-.5);
  fit.onclick = () => resize(1,true);
  dialog.addEventListener('keydown',e=>{
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key==='+' || e.key==='=') grow.click();
    else if (e.key==='-') shrink.click();
    else if (e.key==='0') fit.click();
    else if (scale===1 && e.key==='ArrowLeft') prev.click();
    else if (scale===1 && e.key==='ArrowRight') next.click();
    else return;
    e.preventDefault();
  });
  // Let touch screens use native overflow panning; drag with a mouse on desktop.
  stage.onpointerdown = e => {
    if (scale<=1 || e.pointerType!=='mouse' || e.button!==0) return;
    stage.setPointerCapture(e.pointerId);
    const x = e.clientX+stage.scrollLeft, y = e.clientY+stage.scrollTop;
    stage.onpointermove = ev => {
      if (!stage.hasPointerCapture(ev.pointerId)) return;
      stage.scrollLeft=x-ev.clientX;
      stage.scrollTop=y-ev.clientY;
    };
  };
  stage.onlostpointercapture=()=>{stage.onpointermove=null;};
}
