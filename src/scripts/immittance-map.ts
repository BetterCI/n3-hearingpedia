import { absorb, spectrum } from '../lib/immittance';
const ramp = [
  [27, 36, 67],
  [56, 69, 134],
  [39, 138, 169],
  [72, 210, 189],
  [255, 216, 133],
];
export function pressureMap(canvas: HTMLCanvasElement, choose: (q: number, index: number) => void) {
  let mid = -120,
    pressure = -120,
    bin = 40,
    left = 35,
    bottom = 0,
    right = 0;
  const ctx = canvas.getContext('2d')!,
    top = 23;
  function draw() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.scale(scale, scale);
    const small = w < 455;
    left = small ? 28 : 38;
    right = w - (small ? 17 : 24);
    bottom = h - 22;
    const dx = right - left,
      dy = bottom - top;
    const X = (i: number) => left + (dx * i) / 100;
    const Y = (q: number) => top + (dy * (200 - q)) / 600;
    const step = 2;
    for (let x = 0; x < dx; x += step) {
      const f = 250 * 2 ** ((5 * x) / dx);
      for (let y = 0; y < dy; y += step) {
        const v = absorb(f, 200 - (600 * y) / dy, mid) * 4;
        const k = Math.min(3, Math.floor(v)),
          offset = v - k;
        const rgb = ramp[k].map((value, i) => Math.round(value + (ramp[k + 1][i] - value) * offset));
        ctx.fillStyle = 'rgb(' + rgb.join(',') + ')';
        ctx.fillRect(left + x, top + y, step + 0.5, step + 0.5);
      }
    }
    ctx.fillStyle = '#c6d2e8';
    ctx.textBaseline = 'middle';
    ctx.font = (small ? 10 : 12) + 'px system-ui';
    ctx.fillText('静压 / daPa', 0, 8);
    ctx.textAlign = 'right';
    ctx.fillText('频率 / Hz', w - 1, 8);
    for (const p of [-400, -200, 0, 200]) ctx.fillText(String(p), left - 5, Y(p));
    ctx.textAlign = 'center';
    for (let i = 0; i <= 100; i += 20) {
      const f = spectrum[i];
      ctx.fillText(f >= 1000 ? f / 1000 + 'k' : String(f), X(i), bottom + 14);
    }
    ctx.strokeStyle = '#f6fcff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, Y(pressure));
    ctx.lineTo(right, Y(pressure));
    ctx.moveTo(X(bin), top);
    ctx.lineTo(X(bin), bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(X(bin), Y(pressure), 4, 0, Math.PI * 2);
    ctx.fillStyle = '#161e36';
    ctx.fill();
    ctx.stroke();
  }
  canvas.onclick = (e) => {
    const box = canvas.getBoundingClientRect();
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    choose(
      200 - 5 * Math.round(120 * clamp((e.clientY - box.top - top) / (bottom - top))),
      Math.round(100 * clamp((e.clientX - box.left - left) / (right - left))),
    );
  };
  new ResizeObserver(draw).observe(canvas);
  return (model: number, q: number, i: number) => {
    mid = model;
    pressure = q;
    bin = i;
    draw();
  };
}
