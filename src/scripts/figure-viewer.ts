type Slide={src:string;alt:string;description:string|Node};
export function createFigureViewer(count:()=>number,slide:(index:number)=>Slide,change?:(i:number)=>void){
  const dialog = document.querySelector<HTMLDialogElement>('#figure-view')!;
  const stage = dialog.querySelector<HTMLElement>('.image-stage')!;
  const image = stage.querySelector('img')!;
  const label = dialog.querySelector('h2')!;
  const caption = dialog.querySelector<HTMLElement>('.image-description')!;
  const original = dialog.querySelector<HTMLAnchorElement>('.original')!;
  const button = (name: string) => dialog.querySelector<HTMLButtonElement>('[data-'+name+']')!;
  const fit = button('fit'), grow = button('grow'), shrink = button('shrink');
  const prev = button('older'), next = button('newer');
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
  function show(i:number){
    if(i<0||i>=count())return;
    active=i;
    const selected=slide(i);
    caption.replaceChildren(selected.description);
    caption.hidden=!caption.textContent;
    caption.scrollTop=0;
    label.textContent='插图 '+(i+1)+' / '+count();
    prev.disabled=i===0;
    next.disabled=i===count()-1;
    original.href=selected.src;
    image.alt=selected.alt;
    image.src=selected.src;
    if(!dialog.open)dialog.showModal();
    resize(1,true);
    change?.(i);
  }
  dialog.querySelector<HTMLButtonElement>('[data-dismiss]')!.onclick=()=>dialog.close();
  dialog.onclick=e=>{
    if(e.target!==dialog)return;
    const box=dialog.getBoundingClientRect();
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
  };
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
  return show;
}
