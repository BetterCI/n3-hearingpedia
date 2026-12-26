export const mint = '#79ead7', gold = '#ffc477', lilac = '#b2a3ff';
type Context = CanvasRenderingContext2D;

// Keep coordinates in CSS pixels so text remains legible on narrow screens.
export function plot(canvas: HTMLCanvasElement, draw: (ctx: Context, w: number, h: number) => void) {
  const ctx = canvas.getContext('2d')!;
  function render() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 3);
    if (canvas.width !== Math.round(w*scale)) canvas.width = Math.round(w*scale);
    if (canvas.height !== Math.round(h*scale)) canvas.height = Math.round(h*scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0,0,w,h);
    ctx.font = '12px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    draw(ctx,w,h);
  }
  new ResizeObserver(render).observe(canvas);
  return render;
}

export function label(ctx: Context, text: string, x: number, y: number, align: CanvasTextAlign = 'center', color = '#c4c9df') {
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text,x,y);
}

export function line(ctx: Context, x: number, y: number, endX: number, endY: number, color = '#ffffff22') {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.lineTo(endX,endY);
  ctx.stroke();
}

export function curve(ctx: Context, x: number, width: number, y: (fraction: number) => number, color: string, base?: number) {
  ctx.beginPath();
  const n = Math.ceil(width * 2);
  for (let i=0; i<=n; i++) ctx.lineTo(x + width * i/n, y(i/n));
  if (base !== undefined) {
    ctx.lineTo(x+width,base);
    ctx.lineTo(x,base);
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}
