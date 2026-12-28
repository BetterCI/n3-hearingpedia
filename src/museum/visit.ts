import { collection, colors, type Bi } from './catalog';
import { check } from './sound';
import { play, stop, volume } from './audio';
export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
export const all = <T extends HTMLElement = HTMLElement>(s: string) =>
  Array.from(document.querySelectorAll<T>(s));
export const btn = (s: string) => $<HTMLButtonElement>(s);
export const input = (s: string) => $<HTMLInputElement>(s);
export const body = document.body,
  base = body.dataset.base!,
  assets = body.dataset.assets!,
  id = body.dataset.id;
const dataKey = 'n3:museum:v1';
export let lang = document.documentElement.lang === 'en' ? 1 : 0;
// Explicit language links also apply to subsequent museum pages.
try {
  if (new URL(location.href).searchParams.has('lang'))
    localStorage.setItem('n3:language', lang ? 'en' : 'zh');
} catch {}
export const t = (zh: string, en: string) => (lang ? en : zh);
export const translate = (x: Bi) => x[lang];
export function notice(zh = '', en = '') {
  $('#notice').textContent = t(zh, en);
}
const empty = () => ({ seen: [] as string[], saved: [] as string[] });
let book = empty(),
  canStore = true;
const modes = ['teacher', 'hide', 'kiosk', 'still'];
function readBook() {
  try {
    const obj = JSON.parse(localStorage.getItem(dataKey) ?? 'null');
    if (obj && Array.isArray(obj.seen) && Array.isArray(obj.saved)) book = obj;
  } catch {
    canStore = false;
  }
}
readBook();
let resetTimer = 0;
export const mode = (name: string) => input('#' + name).checked;
function idle() {
  clearTimeout(resetTimer);
  if (mode('kiosk') && (id || $('#invisible.standalone, #invisible.solo') || $('#speech[data-standalone="yes"]') || $('dialog[open]') || scrollY > 0))
    resetTimer = window.setTimeout(() => {
      stop();
      location.replace(base);
    }, 120000);
}
for (const event of ['pointerdown', 'keydown', 'scroll'])
  window.addEventListener(event, idle, { passive: true });
function renderBook() {
  const b = mode('kiosk') ? empty() : book;
  all('.counter').forEach((el) => (el.textContent = String(b.seen.length)));
  for (const a of all('[data-stamp]')) {
    const key = a.dataset.stamp!;
    a.classList.toggle('visited', b.seen.includes(key));
    a.lastElementChild!.textContent = (b.saved.includes(key) ? '♥ ' : '') + (b.seen.includes(key) ? '✓' : '');
  }
  all('[data-seal]').forEach(
    (e) =>
      (e.textContent =
        (b.saved.includes(e.dataset.seal!) ? '♥ ' : '') + (b.seen.includes(e.dataset.seal!) ? '✓' : '')),
  );
  $('#secret').hidden = new Set(collection.filter((e) => b.seen.includes(e.id)).map((e) => e.h)).size < 6;
  if (id) btn('#save').setAttribute('aria-pressed', String(b.saved.includes(id)));
  btn('#clear').hidden = mode('kiosk');
  if (!canStore) notice('此浏览器未允许保存，记录仅在本页有效。', 'Storage unavailable. This page only.');
}
function write() {
  try {
    localStorage.setItem(dataKey, JSON.stringify(book));
  } catch {
    canStore = false;
  }
  renderBook();
}
export function stamp(key = id) {
  if (key && !mode('kiosk') && !book.seen.includes(key)) {
    book.seen.push(key);
    write();
  }
}
if (id)
  btn('#save').onclick = () => {
    if (mode('kiosk')) return;
    book.saved = book.saved.includes(id) ? book.saved.filter((x) => x !== id) : [...book.saved, id];
    write();
  };
btn('#clear').onclick = () => {
  if (
    !mode('kiosk') &&
    confirm(t('清除本机博物馆印章与收藏？', 'Clear museum stamps and favourites on this device?'))
  ) {
    book = empty();
    write();
  }
};
function apply() {
  for (const k of modes) {
    body.classList.toggle(k, mode(k));
    try {
      sessionStorage.setItem('n3:' + k, String(mode(k)));
    } catch {}
  }
  idle();
  renderBook();
  document.dispatchEvent(new Event('museum-settings'));
}
for (const k of modes) {
  const el = input('#' + k);
  let value = null;
  try {
    value = sessionStorage.getItem('n3:' + k);
  } catch {}
  el.checked =
    value === 'true' ||
    (value === null && k === 'still' && matchMedia('(prefers-reduced-motion:reduce)').matches);
  el.onchange = () => {
    if (k === 'teacher') input('#hide').checked = el.checked;
    if (k === 'kiosk' && el.checked && id) {
      apply();
      location.replace(base);
      return;
    }
    apply();
  };
}
apply();
function language() {
  document.documentElement.lang = lang ? 'en' : 'zh-CN';
  $('#lang').textContent = lang ? '中文' : 'EN';
  $('#lang').setAttribute('aria-label', lang ? '切换至中文' : 'Switch to English');
  document.querySelector('.menu-toggle')?.setAttribute('aria-label', t('网站导航', 'Website navigation'));
  document.querySelector('.header-search')?.setAttribute('aria-label', t('全站搜索', 'Search the site'));
  document.querySelector('#primary-nav')?.setAttribute('aria-label', t('主导航', 'Main navigation'));
  const names = [
    'Explore',
    'Films',
    'Labs',
    'Museum',
    'Learn',
    'Models',
    'Map',
    'Terms',
    'Compare',
    'Gallery',
    'Topics',
    'People',
    'About',
  ];
  all('#primary-nav a').forEach((el, i) => {
    el.querySelectorAll('span').forEach((span) => {
      span.dataset.orig ??= span.innerHTML;
      if (lang) span.textContent = names[i];
      else span.innerHTML = span.dataset.orig;
    });
  });
  for (const [sel, labels] of Object.entries({
    '.group-name': ['Explore', 'Resources', 'More'],
    '.tool-trigger': ['Tools'],
    '.header-search span': ['Search'],
  })) {
    all(sel).forEach((el, i) => {
      const n = el.firstChild!;
      el.dataset.original ??= n.textContent ?? '';
      n.textContent = lang ? labels[i] : el.dataset.original;
    });
  }
  all('dialog .close').forEach((el) => el.setAttribute('aria-label', t('关闭', 'Close')));
  apply();
}
$('#lang').onclick = () => {
  lang = 1 - lang;
  try {
    localStorage.setItem('n3:language', lang ? 'en' : 'zh');
  } catch {}
  const u = new URL(location.href);
  u.searchParams.set('lang', lang ? 'en' : 'zh');
  history.replaceState(null, '', u);
  language();
};
function goRandom(classroom: boolean) {
  const choices = collection.filter((e) => e.id !== id && (!classroom || [0, 2].includes(e.device)));
  const unseen = choices.filter((e) => !book.seen.includes(e.id));
  const pool = !classroom && !mode('kiosk') && unseen.length ? unseen : choices;
  location.assign(base + pool[Math.floor(Math.random() * pool.length)].id + '/');
}
all('[data-random]').forEach((b) => (b.onclick = () => goRandom(mode('teacher'))));
$('#class-random').onclick = () => {
  input('#teacher').checked = input('#hide').checked = true;
  apply();
  goRandom(true);
};
if (btn('#class'))
  btn('#class').onclick = () => {
    input('#teacher').checked = input('#hide').checked = true;
    apply();
    open('mode');
  };
function open(key: string) {
  stop();
  $<HTMLDialogElement>('dialog[open]')?.close();
  $<HTMLDialogElement>('#' + key).showModal();
  if (key === 'print') void card();
  idle();
}
all('[data-open]').forEach((b) => (b.onclick = () => open(b.dataset.open!)));
all<HTMLDialogElement>('dialog').forEach((el) => {
  const close = document.createElement('button');
  close.className = 'close';
  close.textContent = '×';
  close.onclick = () => el.close();
  el.prepend(close);
  el.onclose = () => {
    // A queued close event from the modes dialog can follow the next keypress.
    if (el.id === 'listen') stop();
    idle();
  };
});
language();
window.addEventListener('pageshow', () => {
  readBook();
  renderBook();
});
const gain = input('#level');
try {
  gain.value = sessionStorage.getItem('n3:volume') || '14';
} catch {}
function updateLevel() {
  $('#readout').textContent = gain.value + '%';
  try {
    sessionStorage.setItem('n3:volume', gain.value);
  } catch {}
  volume();
}
gain.oninput = updateLevel;
updateLevel();
for (const ear of all('[data-ear]')) {
  ear.onclick = () =>
    void play(
      async () => check(ear.dataset.ear as 'left' | 'right'),
      () => {},
      () => {},
    ).catch(() => notice('无法播放，请检查音频设备。', 'Check audio output.'));
}
$('#project').onclick = async () => {
  $<HTMLDialogElement>('#mode').close();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    body.classList.toggle('project');
    notice('浏览器不支持全屏，已切换投影视图。', 'Fullscreen unavailable. Toggled projection view.');
  }
};
let renderNo = 0;
async function card() {
  const n = ++renderNo;
  const { default: QR } = await import('qrcode');
  const image = new Image(),
    qr = new Image();
  const item = collection.find((e) => e.id === id);
  image.src = assets + (!$('#secret').hidden ? 'portal' : id || 'portal') + '.webp';
  qr.src = await QR.toDataURL($<HTMLLinkElement>('link[rel=canonical]').href, {
    width: 260,
    margin: 4,
    errorCorrectionLevel: 'M',
  });
  await Promise.all([image.decode(), qr.decode()]);
  if (n !== renderNo) return;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext('2d')!;
  const gold = !$('#secret').hidden;
  ctx.fillStyle = '#060e18';
  ctx.fillRect(0, 0, 1080, 1440);
  ctx.drawImage(image, 0, 105, 1080, 720);
  ctx.fillStyle = gold ? '#ffce8b' : colors[item?.h ?? 0];
  ctx.font = '42px Georgia';
  ctx.fillText('n³    Museum of Auditory Illusions', 74, 95);
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 1008, 1368);
  ctx.font = '58px Georgia, serif';
  ctx.fillText(item ? translate(item.title) : t('听觉错觉博物馆', 'Auditory Illusions'), 74, 865, 920);
  ctx.fillStyle = '#f2ece1';
  ctx.font = '36px sans-serif';
  ctx.fillText(
    t('你听到的世界，究竟有多少是大脑创造的？', 'How much of what you hear is created by your brain?'),
    74,
    955,
    930,
  );
  ctx.fillText(input('#signature').value || 'n³ Hearingpedia', 74, 1160, 615);
  ctx.fillText(new Date().toLocaleDateString(lang ? 'en-GB' : 'zh-CN'), 74, 1240);
  ctx.fillText(
    (gold ? '✷  ' : '') +
      $('.counter').textContent +
      ' / ' +
      collection.length +
      '  ' +
      t('件展品', 'exhibits'),
    74,
    1320,
  );
  ctx.drawImage(qr, 734, 1080, 260, 260);
  const png = canvas.toDataURL();
  $<HTMLImageElement>('#souvenir').src = png;
  $<HTMLAnchorElement>('#download').href = png;
  $('#share').onclick = async () => {
    try {
      const file = new File([await (await fetch(png)).blob()], 'n3-museum.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else $('#download').click();
    } catch (err) {
      if ((err as Error).name !== 'AbortError') $('#download').click();
    }
  };
}
input('#signature').oninput = () => void card();
