import { $, all, assets, base, btn, lang, mode, t, translate } from './visit';
import { play, stop } from './audio';
import { loadSpeech, type Language } from './media';
import { illuminate } from './speech-light';
import { fs } from './sound';
import { frame } from '../lib/studio/dsp';
import { excerpts, speechLabels } from './speech-data';
import {
  atomicKey,
  defaults,
  settings,
  methods,
  speechSignal,
  type Method,
  type Version,
} from './speech-dsp';

const standalone = $('#speech').dataset.standalone === 'yes';
const params = standalone ? new URLSearchParams(location.search) : new URLSearchParams();
let method: Method = methods.find((k) => k === params.get('method')) ?? 'atomic';
let version: Version = method;
const preset = { ...defaults };
const requested = Number(params.get('p'));
if (settings[method].includes(requested)) preset[method] = requested;
let voice: Language =
  params.get('voice') === 'en' ? 'en' : params.get('voice') === 'zh' ? 'zh' : lang ? 'en' : 'zh';
let index = excerpts.findIndex((e) => e.id === params.get('clip'));
if (index < 0) index = 0;
const cuts = all<HTMLButtonElement>('[data-speech]');
const transcript = $<HTMLDetailsElement>('#speech-text');
const meter = $<HTMLProgressElement>('#speech-meter');
const canvas = $<HTMLCanvasElement>('#speech-spectrum');
const sweep = $('.speech-graph .sweep');
const error = $('#speech-error');
let active = false,
  revision = 0;
let previousLang = lang;
let cachedKey = '';
const cache = new Map<string, Float32Array>();
let shown: Float32Array | undefined;

function label() {
  const data = speechLabels[method];
  const name = translate(data.name);
  const ratio = preset.atomic + '/32';
  $('#speech-now').textContent =
    version === 'original' ? t('原声', 'Original') : version === 'atomic' ? name + ' · ' + ratio : name;
  $('#speech-ratio').textContent = ratio;
  for (const b of cuts) {
    const selected = b.dataset.speech === version;
    b.setAttribute('aria-current', String(selected));
    b.setAttribute('aria-pressed', String(selected && active));
    b.querySelector('.triangle')!.textContent = selected && active ? '■' : '▶';
  }
  for (const b of all('[data-spoken]')) b.setAttribute('aria-pressed', String(b.dataset.spoken === voice));
  $('#speech-count').textContent = index + 1 + ' / ' + excerpts.length;
  $('#speech-transcript').textContent = excerpts[index].text[voice === 'zh' ? 0 : 1];
  $('#speech-transcript').lang = voice;
  $('#speech-name').textContent = name;
  $('#speech-hint').textContent = translate(data.hint);
  $('#speech-variable').textContent = translate(data.description);
  $('#speech-note').textContent = translate(data.note);
  const ref = $<HTMLAnchorElement>('#speech-reference');
  ref.href = 'https://doi.org/' + data.doi;
  ref.textContent = data.cite + ' ↗';
  $('#speech-code').hidden = $('#speech-abstract').hidden = method !== 'atomic';
  for (const [i, b] of all('[data-preset]').entries()) {
    const p = settings[method][i];
    b.textContent = p + translate(data.unit);
    b.setAttribute('aria-pressed', String(p === preset[method]));
  }
}
function link() {
  const url = new URL(base + 'speech/', location.origin);
  url.searchParams.set('method', method);
  if (index) url.searchParams.set('clip', excerpts[index].id);
  if (method === 'atomic' || preset[method] !== defaults[method])
    url.searchParams.set('p', String(preset[method]));
  url.searchParams.set('voice', voice);
  url.searchParams.set('lang', lang ? 'en' : 'zh');
  if (standalone) history.replaceState(null, '', url);
  else $<HTMLAnchorElement>('#speech-link').href = url.href;
}

// Fixed scale for all examples. A 32 ms Hann window, with the time axis centred on each frame.
function plot(y: Float32Array) {
  if (shown === y) return;
  shown = y;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = (canvas.width = 456),
    h = (canvas.height = 256);
  const pixels = ctx.createImageData(w, h);
  const palette = [
    [6, 15, 26],
    [13, 46, 69],
    [34, 120, 138],
    [117, 211, 199],
    [255, 197, 110],
    [255, 250, 224],
  ];
  for (let i = 0; i < w; i++) {
    const { mag } = frame(y, Math.round((y.length * (i + 0.5)) / w) - 256);
    for (let j = 0; j < h; j++) {
      const db = 20 * Math.log10(mag[j] / 128 + 1e-8);
      const v = Math.max(0, Math.min(4.999, (db + 80) / 14)),
        k = Math.floor(v);
      const start = ((h - j - 1) * w + i) * 4;
      for (let rgb = 0; rgb < 3; rgb++)
        pixels.data[start + rgb] = palette[k][rgb] * (1 - v + k) + palette[k + 1][rgb] * (v - k);
      pixels.data[start + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
}
async function prepare(token: number) {
  const key = 'listening/' + excerpts[index].id + '-' + voice;
  const kind = version,
    p = kind === 'original' ? 0 : preset[kind];
  const cut = kind + '/' + p;
  const input = await loadSpeech(assets, kind === 'atomic' ? atomicKey(key, p) : key, voice, kind === 'sine');
  if (token !== revision) return input.clip; // The audio engine also discards cancelled requests.
  if (cachedKey !== key) {
    cache.clear();
    cachedKey = key;
  }
  if (!cache.has(cut)) {
    const source = kind === 'atomic' ? { ...input, atomicChannels: p } : input;
    cache.set(cut, speechSignal(source, kind, p));
  }
  const y = cache.get(cut)!;
  plot(y);
  $('#speech-time').textContent = (y.length / fs).toFixed(1) + ' s';
  return y;
}
function failed() {
  error.textContent = t('这段声音未能载入，请再点一次。', 'Could not play this sample. Tap to retry.');
}
function refresh() {
  label();
  if (!standalone) link();
  const token = ++revision;
  void prepare(token).catch(() => {
    if (token === revision) failed();
  });
}
function listen(next: Version, toggle = false) {
  const pause = toggle && active && next === version;
  stop();
  if (pause) return;
  if (next !== 'original') method = next;
  version = next;
  const token = ++revision;
  active = true;
  error.textContent = '';
  meter.value = 0;
  label();
  link();
  const art = cuts.find((b) => b.dataset.speech === next)!;
  const progress = art.querySelector('progress');
  const overlay = art.querySelector('canvas');
  let output: Float32Array;
  if (progress) {
    progress.value = 0;
    progress.hidden = false;
  }
  void play(
    async () => {
      output = await prepare(token);
      return [output, output];
    },
    (time, duration) => {
      meter.value = time / duration;
      const still = mode('still');
      if (progress) progress.value = meter.value;
      if (overlay && next !== 'original') {
        overlay.hidden = still;
        if (!still) illuminate(overlay, next, output, time);
      }
      sweep.hidden = still;
      sweep.style.left = 100 * meter.value + '%';
    },
    (complete) => {
      revision++;
      active = false;
      meter.value = complete ? 1 : 0;
      if (overlay) overlay.hidden = true;
      if (progress) progress.hidden = true;
      sweep.hidden = true;
      label();
    },
  ).catch(failed);
}
for (const b of cuts) b.onclick = () => listen(b.dataset.speech as Version, true);
for (const b of all('[data-preset]'))
  b.onclick = () => {
    preset[method] = settings[method][Number(b.dataset.preset)];
    listen(method);
  };
for (const b of all('[data-spoken]'))
  b.onclick = () => {
    voice = b.dataset.spoken as Language;
    transcript.open = false;
    listen(method);
  };
btn('#speech-more').onclick = () => {
  index = (index + 1) % excerpts.length;
  transcript.open = false;
  listen(method);
};
document.addEventListener('museum-settings', () => {
  const switched = lang !== previousLang;
  if (switched || (mode('hide') && version === 'original')) {
    if (active) stop();
    if (switched) voice = lang ? 'en' : 'zh';
    previousLang = lang;
    transcript.open = false;
    version = method;
    meter.value = 0;
    if (standalone) link();
    if (visible) refresh();
  }
  label();
  if (!standalone) link();
});
let visible = false;
function init() {
  visible = true;
  if (!active && !shown) refresh();
}
label();
if (!standalone) link();
if (standalone || !('IntersectionObserver' in window)) init();
else {
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      init();
    },
    { rootMargin: '180px' },
  );
  observer.observe($('.speech .cuts'));
}
