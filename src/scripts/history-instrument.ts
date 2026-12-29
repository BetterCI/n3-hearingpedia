import { fmt, modelFor, parameter } from '../lib/history-instruments/models';
import type { viewer } from '../lib/history-instruments/viewer';

const host = document.querySelector<HTMLElement>('[data-model]');
if (host) mount(host);
function mount(root: HTMLElement) {
  const m = modelFor(root.dataset.model!);
  const t = (zh: string, en: string) => (document.documentElement.lang === 'en' ? en : zh);
  const $ = <E extends HTMLElement = HTMLElement>(s: string) => root.querySelector<E>(s)!;
  const act = (name: string) => $<HTMLButtonElement>('[data-act="' + name + '"]');
  const canvas = $<HTMLCanvasElement>('[data-object]'),
    slider = $<HTMLInputElement>('#setting');
  const still = $<HTMLImageElement>('[data-still]'),
    status = $('[data-offline]');
  const params = new URLSearchParams(location.search);
  let value = m.start,
    open = params.get('open') === '1',
    cut = params.get('cut') === '1';
  let selected = ['0', '1', '2'].indexOf(params.get('part') ?? '');
  if (params.has('setting')) {
    try {
      value = parameter(m, Number(params.get('setting')));
    } catch {
      /* Invalid links use the documented reference setting. */
    }
  }
  let az = m.az,
    el = m.el,
    zoom = 1,
    time = 0,
    playing = false,
    last = 0,
    frame = 0;
  let engine: ReturnType<typeof viewer> | undefined;
  function sync() {
    const u = new URL(location.href);
    for (const [name, state] of Object.entries({
      setting: value === m.start ? '' : fmt(value),
      open: open ? '1' : '',
      cut: cut ? '1' : '',
      part: selected >= 0 ? String(selected) : '',
    })) {
      if (state) u.searchParams.set(name, state);
      else u.searchParams.delete(name);
    }
    if (location.href !== u.href) history.replaceState(history.state, '', u);
  }
  function read() {
    slider.value = fmt(value);
    $('[data-value]').textContent = fmt(value) + ' ' + m.suffix;
    $('[data-result]').textContent = fmt(m.compute(value));
    slider.setAttribute('aria-valuetext', fmt(value) + ' ' + m.suffix);
  }
  function draw() {
    if (!engine) return;
    el = Math.min(87, Math.max(-87, el));
    zoom = Math.min(4, Math.max(0.53, zoom));
    engine.view(az, el, zoom);
    engine.draw(value, time, open, cut);
  }
  function update() {
    read();
    sync();
    act('open').setAttribute('aria-pressed', String(open));
    act('cut').setAttribute('aria-pressed', String(cut));
    root
      .querySelectorAll('[data-part]')
      .forEach((b, i) => b.setAttribute('aria-pressed', String(i === selected)));
    engine?.select(selected);
    draw();
  }
  function tick(now: number) {
    if (!playing) return;
    if (!last) last = now;
    const dt = now - last;
    if (dt >= 1000 / 30) {
      last = now;
      time += Math.min(dt / 1000, 0.1);
      const step = Math.round((((m.max - m.min) / m.step) * (1 - Math.cos((time * Math.PI) / 5))) / 2);
      const next = Number((m.min + step * m.step).toFixed(6));
      if (next !== value) {
        value = next;
        read();
      }
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function play(on: boolean) {
    if (playing === on) return;
    playing = on;
    act('play').setAttribute('aria-pressed', String(on));
    act('play').textContent = on ? t('暂停演示', 'Pause') : t('慢速演示', 'Animate');
    $('[data-result]').setAttribute('aria-live', on ? 'off' : 'polite');
    if (on) {
      last = 0;
      time = (5 * Math.acos(1 - (2 * (value - m.min)) / (m.max - m.min))) / Math.PI;
      frame = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(frame);
      sync();
    }
  }
  function home() {
    az = m.az;
    el = m.el;
    zoom = 1;
    draw();
  }
  function use(x: number) {
    play(false);
    value = x;
    time = 0;
    update();
  }
  slider.oninput = () => use(slider.valueAsNumber);
  act('compare').onclick = () => use(m.other);
  act('reset').onclick = () => {
    open = cut = false;
    selected = -1;
    home();
    use(m.start);
  };
  act('play').onclick = () => play(!playing);
  act('open').onclick = () => {
    open = !open;
    update();
  };
  act('cut').onclick = () => {
    cut = !cut;
    update();
  };
  act('home').onclick = home;
  act('plus').onclick = () => {
    zoom *= 1.2;
    draw();
  };
  act('minus').onclick = () => {
    zoom /= 1.2;
    draw();
  };
  act('left').onclick = () => {
    az -= 20;
    draw();
  };
  act('right').onclick = () => {
    az += 20;
    draw();
  };
  const choose = (i: number) => {
    selected = i;
    update();
  };
  root
    .querySelectorAll<HTMLButtonElement>('[data-part]')
    .forEach((b, i) => (b.onclick = () => choose(selected === i ? -1 : i)));
  act('copy').hidden = false;
  act('copy').onclick = async () => {
    play(false);
    sync();
    try {
      await navigator.clipboard.writeText(location.href);
      $('[data-copy]').textContent = t('已复制', 'Copied');
    } catch {
      $('[data-copy]').textContent = location.href;
    }
  };
  canvas.onkeydown = (e) => {
    switch (e.key) {
      case 'ArrowLeft':
        az -= 12;
        break;
      case 'ArrowRight':
        az += 12;
        break;
      case 'ArrowUp':
        el += 9;
        break;
      case 'ArrowDown':
        el -= 9;
        break;
      case '+':
      case '=':
        zoom *= 1.15;
        break;
      case '-':
        zoom /= 1.15;
        break;
      case 'Home':
        home();
        break;
      default:
        return;
    }
    e.preventDefault();
    draw();
  };
  const active = new Map<number, PointerEvent>();
  const distance = () => {
    const [a, b] = [...active.values()];
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  let start: PointerEvent | undefined;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    active.set(e.pointerId, e);
    start = active.size === 1 ? e : undefined;
  };
  canvas.onpointermove = (e) => {
    const old = active.get(e.pointerId);
    if (!old) return;
    const pinch = active.size === 2 ? distance() : 0;
    active.set(e.pointerId, e);
    if (pinch > 0) zoom *= distance() / pinch;
    else if (active.size === 1) {
      if (start && Math.hypot(start.clientX - e.clientX, start.clientY - e.clientY) > 4) start = undefined;
      az -= (e.clientX - old.clientX) * 0.55;
      el += (e.clientY - old.clientY) * 0.48;
    }
    draw();
  };
  canvas.onpointerup = (e) => {
    if (start && engine) {
      const rect = canvas.getBoundingClientRect();
      choose(engine.pick((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height));
    }
    active.delete(e.pointerId);
    start = undefined;
  };
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    active.delete(e.pointerId);
    start = undefined;
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      zoom *= Math.exp(-e.deltaY * 0.0014);
      draw();
    },
    { passive: false },
  );
  $('[data-controls]').hidden = false;
  update();
  const resize = () => {
    const { width, height } = canvas.getBoundingClientRect();
    if (width && height && engine) {
      engine.resize(width, height, Math.min(devicePixelRatio, 1.75));
      draw();
    }
  };
  const observer = new ResizeObserver(resize);
  function toggle(enabled: boolean) {
    canvas.hidden = !enabled;
    still.hidden = status.hidden = enabled;
    root.querySelectorAll<HTMLElement>('[data-webgl]').forEach((e) => (e.hidden = !enabled));
  }
  function fallback() {
    play(false);
    observer.disconnect();
    engine = undefined;
    toggle(false);
    root.dataset.render = 'static';
    status.textContent = t(
      '三维显示不可用。下方两幅图展示固定设置，模型读数仍可调节。',
      '3D unavailable. The two plates show fixed settings. You can still adjust the numerical model.',
    );
    $<HTMLDetailsElement>('#comparison').open = true;
  }
  let disposed = false;
  canvas.addEventListener('webglcontextlost', () => {
    if (!disposed) fallback();
  });
  async function init() {
    try {
      const api = await import('../lib/history-instruments/viewer');
      if (disposed) return;
      engine = api.viewer(canvas);
      engine.load(m);
      toggle(true);
      resize();
      update();
      observer.observe(canvas.parentElement!);
      root.dataset.render = 'ready';
    } catch {
      fallback();
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) play(false);
  });
  const timer = window.setTimeout(init, 130);
  window.addEventListener('pagehide', (e) => {
    play(false);
    if (!e.persisted) {
      disposed = true;
      clearTimeout(timer);
      observer.disconnect();
      engine?.dispose();
    }
  });
}
