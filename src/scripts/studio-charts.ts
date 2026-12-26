import { type Chart, clamp, num } from '../lib/studio/core';
const colors = ['#79ead7', '#ffc477', '#c0b0ff', '#ff9ab9'];
const left = 42,
  bottom = 28,
  top = 12,
  right = 21;
type Drag = (x: number, y: number, phase: 'start' | 'move' | 'end') => void;
function limits(c: Chart) {
  let min = Infinity,
    max = -Infinity;
  for (const series of Object.values(c.series)) {
    for (let i = 0; i < series.length; i++) {
      min = Math.min(min, series[i]);
      max = Math.max(max, series[i]);
    }
  }
  const pad = (max - min) * 0.07 || 0.5;
  return c.bounds || [min - pad, max + pad];
}
function fmt(x: number) {
  return Math.abs(x) > 9999 || (Math.abs(x) < 0.001 && x !== 0)
    ? x.toExponential(1)
    : num(x, Math.abs(x) < 1 ? 3 : 1);
}
function render(canvas: HTMLCanvasElement, c: Chart, id: string) {
  if (id === 'poles' && c.points && canvas.clientWidth) {
    canvas.style.height = canvas.clientWidth - left - right + top + bottom + 'px';
  }
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    dpr = Math.min(devicePixelRatio || 1, 2);
  if (!w || !h) return;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  const dx = w - left - right,
    dy = h - bottom - top;
  const [low, high] = limits(c);
  const x = (v: number) => left + (dx * (v - c.lo)) / (c.hi - c.lo);
  const y = (v: number) => top + dy * (1 - (v - low) / (high - low));
  ctx.font = '11px system-ui,sans-serif';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#ffffff20';
  ctx.fillStyle = '#c9cce1';
  ctx.beginPath();
  const harmonics = id === 'timbre' && c.x === '谐波序号';
  const beats = id === 'beats' && c.x === 's';
  const ticks = harmonics ? c.hi - c.lo : beats ? 4 : w < 370 ? 3 : 5;
  for (let i = 0; i <= ticks; i++) {
    const a = left + (dx * i) / ticks;
    const tick = c.lo + ((c.hi - c.lo) * i) / ticks;
    ctx.textAlign = 'center';
    ctx.fillText(
      fmt(c.x === '试次' ? Math.round(tick) : tick),
      c.x === '试次' ? x(Math.round(tick)) : a,
      h - 11,
      42,
    );
    ctx.moveTo(a, top);
    ctx.lineTo(a, h - bottom);
  }
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const a = top + (dy * i) / 4;
    const axis = 1 - i / 4;
    const value = c.raster
      ? axis * (id === 'paint' || id === 'denoise' || id === 'separate' ? 8 : c.raster.length)
      : low + (high - low) * axis;
    ctx.fillText(fmt(value), left - 7, a, 34);
    ctx.moveTo(left, a);
    ctx.lineTo(w - right, a);
  }
  ctx.stroke();
  if (c.raster) {
    const m = c.raster;
    let peak = 0.0000001;
    for (const row of m) for (let i = 0; i < row.length; i++) peak = Math.max(peak, Math.abs(row[i]));
    const map = document.createElement('canvas');
    map.width = m[0].length;
    map.height = m.length;
    const pixel = map.getContext('2d')!;
    const image = pixel.createImageData(map.width, map.height);
    m.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const v = row[i] / peak,
          t = Math.sqrt(Math.abs(v)),
          base = 4 * ((m.length - 1 - j) * row.length + i);
        const color = v < 0 ? [248, 126, 120] : [95, 240, 213];
        for (let k = 0; k < 3; k++) image.data[base + k] = [29, 34, 64][k] * (1 - t) + color[k] * t;
        image.data[base + 3] = 255;
      }
    });
    pixel.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(map, left, top, dx, dy);
    if (id === 'paint') {
      const cells = (canvas as HTMLCanvasElement & { mask?: Float32Array[] }).mask;
      ctx.fillStyle = '#ffbc762c';
      cells?.forEach((r, j) =>
        r.forEach((v, i) => {
          if (v)
            ctx.fillRect(
              left + (dx * i) / r.length,
              top + dy * (1 - (j + 1) / cells.length),
              dx / r.length,
              dy / cells.length,
            );
        }),
      );
    }
    return;
  }
  if (id === 'poles' && c.points) {
    ctx.beginPath();
    ctx.ellipse(x(0), y(0), dx / 3, dy / 3, 0, 0, 2 * Math.PI);
    ctx.strokeStyle = '#aaa4cf';
    ctx.stroke();
  }
  Object.values(c.series).forEach((row, j) => {
    if (harmonics) {
      // Discrete harmonics have no energy between adjacent orders.
      ctx.fillStyle = colors[j % colors.length];
      const width = Math.min(8, dx / (2 * row.length));
      for (let i = 0; i < row.length; i++) {
        ctx.fillRect(x(c.lo + i) - width / 2, y(row[i]), width, y(0) - y(row[i]));
      }
      return;
    }
    const positions = c.positions?.[j];
    const scatter = !!positions?.length;
    ctx.strokeStyle = ctx.fillStyle = colors[j % colors.length];
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < row.length; i++) {
      const u = scatter ? x(positions![i]) : left + (dx * i) / Math.max(1, row.length - 1);
      const v = y(row[i]);
      if (scatter || row.length === 1) {
        ctx.moveTo(u + 4, v);
        ctx.arc(u, v, 4, 0, 2 * Math.PI);
      } else if (id === 'locking' && row.length === 24) {
        ctx.fillRect(u - dx / 60, v, dx / 30, y(0) - v);
      } else ctx.lineTo(u, v);
    }
    if (scatter || row.length === 1) ctx.fill();
    else ctx.stroke();
    if (!scatter && row.length > 2 && row.length < 20)
      for (let i = 0; i < row.length; i++) {
        ctx.beginPath();
        ctx.arc(left + (dx * i) / (row.length - 1), y(row[i]), 4, 0, Math.PI * 2);
        ctx.fill();
      }
  });
}

export function charts(host: HTMLElement, id: string, drag?: Drag) {
  let plots: Chart[] = [];
  let canvases: HTMLCanvasElement[] = [];
  const redraw = () => plots.forEach((c, i) => render(canvases[i], c, id));
  new ResizeObserver(redraw).observe(host);
  const narrow = matchMedia('(max-width:900px)');
  const picker = document.createElement('select');
  picker.className = 'plot-picker';
  picker.setAttribute('aria-label', '选择观察的图表');
  function showPanel() {
    for (const [i, canvas] of canvases.entries()) {
      canvas.parentElement!.hidden = narrow.matches && picker.value !== '' && picker.value !== String(i);
    }
    redraw();
  }
  picker.onchange = showPanel;
  narrow.addEventListener('change', showPanel);
  function mount(c: Chart, i: number) {
    const panel = document.createElement('div');
    panel.className = 'plot-panel';
    const head = document.createElement('div');
    head.className = 'plot-title';
    head.textContent = c.title;
    const axis = document.createElement('span');
    axis.textContent = c.x;
    head.append(axis);
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    if (i === 0 && drag) {
      canvas.className = 'direct';
      const read = (event: PointerEvent, phase: 'start' | 'move' | 'end') => {
        const rect = canvas.getBoundingClientRect();
        drag(
          clamp((event.clientX - rect.left - left) / (rect.width - left - right)),
          clamp(1 - (event.clientY - rect.top - top) / (rect.height - bottom - top)),
          phase,
        );
      };
      canvas.onpointerdown = (e) => {
        if (!e.isPrimary || e.button !== 0) return;
        canvas.setPointerCapture(e.pointerId);
        read(e, 'start');
      };
      canvas.onpointermove = (e) => {
        if (canvas.hasPointerCapture(e.pointerId)) read(e, 'move');
      };
      canvas.onpointerup = (e) => {
        if (canvas.hasPointerCapture(e.pointerId)) read(e, 'end');
      };
    }
    const key = document.createElement('div');
    key.className = 'chart-key';
    panel.append(head, canvas, key);
    host.append(panel);
    return canvas;
  }
  return (data: Chart[], mask?: Float32Array[]) => {
    plots = data;
    if (canvases.length !== plots.length) {
      host.replaceChildren();
      picker.replaceChildren();
      if (plots.length >= 3 || id === 'beats') {
        host.append(picker);
        plots.forEach((p, i) =>
          picker.add(new Option(i + 1 + ' / ' + plots.length + '　' + p.title, String(i))),
        );
        picker.add(new Option('同时查看全部图表', ''));
      }
      canvases = plots.map(mount);
      showPanel();
    }
    plots.forEach((c, i) => {
      if (picker.options[i]) picker.options[i].textContent = i + 1 + ' / ' + plots.length + '　' + c.title;
      const canvas = canvases[i];
      const head = canvas.previousElementSibling!;
      head.firstChild!.textContent = c.title;
      head.lastElementChild!.textContent = c.x;
      canvas.setAttribute(
        'aria-label',
        [c.title, c.x, c.y, ...Object.keys(c.series)].filter(Boolean).join(' · '),
      );
      const key = canvas.nextElementSibling!;
      key.replaceChildren();
      if (c.raster) {
        key.textContent = c.y + ' · ' + (id === 'strf' ? '绿色为正，红色为负' : '亮度按本图最大值缩放');
        if (id === 'paint') Object.assign(canvas, { mask });
      } else
        Object.keys(c.series).forEach((name, j) => {
          const tag = document.createElement('span');
          tag.style.color = colors[j % colors.length];
          tag.textContent = '━ ' + name;
          key.append(tag);
        });
    });
    redraw();
  };
}

export function download(filename: string, body: string, type = 'text/csv') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([type === 'text/csv' ? '\ufeff' : '', body], { type: type + ';charset=utf-8' }),
  );
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function chartCSV(plots: Chart[]) {
  const rows = ['chart,series,x,y'];
  const quote = (text: string) => '"' + text.replaceAll('"', '""') + '"';
  for (const c of plots) {
    Object.entries(c.series).forEach(([name, row], j) => {
      for (let i = 0; i < row.length; i++) {
        const x = c.positions?.[j]?.[i] ?? c.lo + ((c.hi - c.lo) * i) / Math.max(1, row.length - 1);
        rows.push([quote(c.title), quote(name), x, row[i]].join(','));
      }
    });
    c.raster?.forEach((row, r) => {
      for (let i = 0; i < row.length; i++)
        rows.push([quote(c.title), r + 1, c.lo + ((c.hi - c.lo) * i) / row.length, row[i]].join(','));
    });
  }
  return rows.join('\r\n');
}
