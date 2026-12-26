import { bins, edges, steadyGain, mappedFrequency, type Analysis, type Program } from '../lib/hearing-aid';
import { clamp } from '../lib/studio/core';

export type View = 'spectrum' | 'gain' | 'curve' | 'lowering';
const mint = '#77ebd3',
  gold = '#ffc486',
  ink = '#c6cee5',
  violet = '#c1a5ff';
const ramp = [
  [21, 30, 54],
  [32, 53, 89],
  [49, 99, 140],
  [51, 174, 181],
  [133, 235, 205],
  [255, 224, 147],
];
function image(values: Uint8Array, n: number) {
  const surface = document.createElement('canvas');
  surface.width = n;
  surface.height = bins;
  const ctx = surface.getContext('2d')!,
    pixels = ctx.createImageData(n, bins);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < bins; k++) {
      const j = 4 * ((bins - 1 - k) * n + i);
      const v = (values[i * bins + k] / 255) * (ramp.length - 1),
        s = Math.min(ramp.length - 2, Math.floor(v));
      for (let c = 0; c < 3; c++) pixels.data[j + c] = ramp[s][c] + (ramp[s + 1][c] - ramp[s][c]) * (v - s);
      pixels.data[j + 3] = 255;
    }
  ctx.putImageData(pixels, 0, 0);
  return surface;
}
export function createPlot(canvas: HTMLCanvasElement, needle: HTMLElement, seek: (fraction: number) => void) {
  const ctx = canvas.getContext('2d')!;
  let view: View = 'spectrum',
    source: Analysis | undefined,
    settings: Program;
  let spectrograms: HTMLCanvasElement[] = [];
  let selected = 0,
    duration = 1,
    current = 0;
  let left = 36,
    right = 10;
  const timed = () => view === 'spectrum' || view === 'gain';
  function move(seconds: number) {
    current = seconds;
    needle.hidden = !timed() || !source;
    if (!needle.hidden)
      needle.style.left = left + clamp(seconds / duration) * (canvas.clientWidth - left - right) + 'px';
  }
  function draw() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || !source) return;
    const compact = w < 450,
      scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.scale(scale, scale);
    const a = source,
      b = settings.bands[selected];
    left = compact ? 32 : 43;
    right = compact ? 12 : 18;
    const dx = w - left - right;
    const x = (fraction: number) => left + dx * fraction;
    const font = compact ? 10.5 : 12;
    const label = (
      str: string,
      x: number,
      y: number,
      color = ink,
      align: CanvasTextAlign = 'left',
      strong = false,
    ) => {
      ctx.fillStyle = color;
      ctx.font = (strong ? '600 ' : '') + font + 'px system-ui, sans-serif';
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(str, x, y);
    };
    function line(x: number, y: number, u: number, v: number, color = '#a3b7e435', dash: number[] = []) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.setLineDash(dash);
      ctx.moveTo(x, y);
      ctx.lineTo(u, v);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const legend = (text: string, y: number, color: string) => label(text, 1, y, color, 'left', true);
    function panel(
      top: number,
      bottom: number,
      min: number,
      max: number,
      ticks: number[],
      xTicks: number,
      format: (i: number) => string,
    ) {
      const y = (value: number) => bottom - (bottom - top) * clamp((value - min) / (max - min));
      for (const tick of ticks) {
        const v = y(tick);
        label(String(tick), left - 8, v, ink, 'right');
        line(left, v, x(1), v);
      }
      for (let i = 0; i <= xTicks; i++) {
        const u = x(i / xTicks);
        line(u, top, u, bottom);
        if (format(i)) label(format(i), u, bottom + 16, ink, 'center');
      }
      return y;
    }
    const count = compact ? 4 : 6;
    const timeLabel = (i: number) => String(+((duration * i) / count).toFixed(2));
    const range = edges[selected] + '–' + edges[selected + 1] + ' Hz';
    const mid = Math.floor((h - 41) / 2);
    if (view === 'spectrum') {
      for (let i = 0; i < 2; i++) {
        const top = i ? mid + 43 : 30,
          bottom = i ? h - 28 : mid + 4;
        legend((i ? 'B　处理后' : 'A　原声') + '  /  kHz', top - 20, i ? mint : gold);
        if (i === 0) label(compact ? '时间 / s' : '时间 / s　·　同一色标', w - right, top - 20, ink, 'right');
        ctx.drawImage(spectrograms[i], left, top, dx, bottom - top);
        panel(top, bottom, 0, 8, compact ? [0, 4, 8] : [0, 2, 4, 6, 8], count, i ? timeLabel : () => '');
      }
    } else if (view === 'gain') {
      const first = panel(37, mid + 4, -90, 0, [-90, -60, -30, 0], count, () => '');
      const gains = a.frames.map((f) => f.gains[selected]);
      const low = Math.floor(Math.min(-5, ...gains) / 5) * 5,
        high = Math.ceil(Math.max(5, ...gains) / 5) * 5;
      const step = high - low > 40 ? 20 : high - low > 20 ? 10 : 5;
      const ticks = Array.from(
        { length: Math.floor(high / step) - Math.ceil(low / step) + 1 },
        (_, i) => (i + Math.ceil(low / step)) * step,
      );
      const second = panel(mid + 51, h - 28, low, high, ticks, count, timeLabel);
      legend('频带电平 / dBFS', 11, ink);
      label(range, w - right, 11, ink, 'right');
      legend('实际增益 / dB', mid + 29, violet);
      label('时间 / s', w - right, mid + 29, ink, 'right');
      function path(y: (v: number) => number, values: number[], color: string) {
        ctx.beginPath();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = color;
        a.frames.forEach((frame, i) => ctx.lineTo(x(frame.time / duration), y(values[i])));
        ctx.lineTo(x(1), y(values[values.length - 1]));
        ctx.stroke();
      }
      path(
        first,
        a.frames.map((f) => f.input[selected]),
        gold,
      );
      path(
        first,
        a.frames.map((f) => f.input[selected] + f.gains[selected]),
        mint,
      );
      path(second, gains, violet);
    } else {
      const curve = view === 'curve';
      const start = curve ? -80 : 0,
        end = curve ? 0 : 8;
      const y = panel(
        46,
        h - 43,
        curve ? -95 : start,
        curve ? 30 : end,
        curve ? [-80, -60, -40, -20, 0, 20] : [0, 2, 4, 6, 8],
        4,
        (i) => String(start + ((end - start) * i) / 4),
      );
      legend(curve ? '稳态输出 / dBFS' : '输出频率 / kHz', 12, mint);
      label(curve ? range : '高频映射', w - right, 12, ink, 'right');
      label(curve ? '输入 / dBFS' : '输入频率 / kHz', x(0.5), h - 6, ink, 'center');
      const hinge = curve ? b.knee : settings.cutoff / 1000;
      const map = (u: number) =>
        curve ? u + steadyGain(u, b, settings.compress) : mappedFrequency(u * 1000, settings) / 1000;
      const u = x((hinge - start) / (end - start));
      line(x(0), y(start), x(1), y(end), '#f6ba7b', [6, 4]);
      ctx.strokeStyle = mint;
      ctx.lineWidth = 2.7;
      ctx.beginPath();
      ctx.moveTo(x(0), y(map(start)));
      ctx.lineTo(u, y(map(hinge)));
      ctx.lineTo(x(1), y(map(end)));
      ctx.stroke();
      if (curve ? settings.compress : settings.lower) {
        line(u, y(map(hinge)), u, h - 43, '#c7b9ea', [3, 4]);
        ctx.fillStyle = violet;
        ctx.beginPath();
        ctx.arc(u, y(map(hinge)), 4.5, 0, 2 * Math.PI);
        ctx.fill();
        label(
          (curve ? '拐点 ' : '起点 ') + hinge + (curve ? ' dBFS' : ' kHz'),
          u,
          y(map(hinge)) - 15,
          violet,
          'center',
          true,
        );
      }
    }
    move(current);
  }
  canvas.onclick = (event) => {
    if (!timed() || !source) return;
    const box = canvas.getBoundingClientRect();
    seek(clamp((event.clientX - box.left - left) / (box.width - left - right)));
  };
  new ResizeObserver(draw).observe(canvas);
  return {
    move,
    set(a: Analysis, p: Program, channel: number, nextView: View, seconds: number) {
      if (source !== a) spectrograms = [image(a.before, a.frames.length), image(a.after, a.frames.length)];
      source = a;
      settings = p;
      selected = channel;
      view = nextView;
      duration = seconds;
      canvas.style.cursor = timed() ? 'crosshair' : 'default';
      draw();
    },
  };
}
