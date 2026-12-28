import { collection, speechIDs, tour } from './catalog';
import { render, route, fs, type Pair, type Input, type Routing } from './sound';
import { actions } from './touch';
import { paint } from './display';
import { stop, play } from './audio';
import { all, $, input, btn, t, mode, id, lang, translate, base, assets, stamp, notice } from './visit';

const e = collection.find((x) => x.id === id)!;
const [, , , initial, unit] = e.range;
const plot = $<HTMLCanvasElement>('#plot');
const report = $<HTMLTextAreaElement>('#report');
const av = e.h === 3;
const cache = new Map<string, Input>();
const faces = new Map<number, HTMLImageElement>();
let p = initial,
  m = 0,
  ear: Routing = 'stereo',
  voice = lang ? 'en' : 'zh';
let playing = false,
  heard = false,
  judged = false,
  revealed = false,
  blind = false;
let signals: Pair | undefined, data: Input | undefined, face: HTMLImageElement | undefined;
let token = 0,
  lastTime = 0,
  unsure = false,
  firstVoice = voice;
const five = new URLSearchParams(location.search).get('tour') === '5';
const tourIndex = tour.indexOf(e.id);
function showSettings() {
  if (five && tourIndex >= 0) {
    $('#ordinal').textContent = '5 min · ' + (tourIndex + 1) + ' / ' + tour.length;
    const next = tour[tourIndex + 1];
    $<HTMLAnchorElement>('#next').href = base + (next ? next + '/?tour=5' : '');
    if (!next) $('#next').textContent = t('完成精选', 'Finish tour') + ' →';
  }
  $('#setting').textContent = p + ' ' + unit;
  input('#dial').value = String(p);
  for (const key of ['condition', 'route', 'voice']) {
    for (const el of all('[data-' + key + ']'))
      el.setAttribute(
        'aria-pressed',
        String(el.dataset[key] === String(key === 'condition' ? m : key === 'route' ? ear : voice)),
      );
  }
}
function format(time: number) {
  return '0:' + time.toFixed(1).padStart(4, '0');
}
function draw(time: number) {
  if (!signals) return;
  lastTime = time;
  const show = revealed && !blind;
  const visual = av && (playing || show);
  $('#cover').hidden = show || visual;
  plot.hidden = !show && !visual;
  const caption = paint(plot, e.id, p, m, time, signals, show, ear, data, face);
  $('#caption').textContent = show ? caption + ' ' + translate(actions[e.id].hint) : '';
  plot.classList.toggle('explore', show);
  plot.setAttribute('aria-label', show && caption ? caption : translate(e.ask));
}
function ui() {
  if (mode('hide') && revealed) reset();
  $('#judgement').hidden = judged;
  $('#result').hidden = !judged;
  $('#prompt').hidden = heard || judged;
  $('#locked').hidden = !mode('hide') || revealed;
  $('#reveal').hidden = mode('hide') || revealed;
  $('#insight').hidden = $('#discovery').hidden = !revealed;
  btn('#submit').disabled = !heard || !report.value.trim();
  btn('#unsure').disabled = !heard;
  if (unsure) $('#response').textContent = t('暂不确定', 'Unsure');
  btn('#play').textContent = playing
    ? t('■ 停止', '■ Stop')
    : heard
      ? t('▶ 重播', '▶ Replay')
      : t('▶ 播放', '▶ Play');
  showSettings();
  if (signals) draw(lastTime);
}
async function loadClip() {
  const key = id === 'mcgurk' ? 'syllable' : voice;
  if (!cache.has(key)) {
    const response = await fetch(assets + key + '.wav');
    if (!response.ok) throw Error(key);
    const bytes = await response.arrayBuffer(),
      view = new DataView(bytes);
    // WAV headers may contain LIST chunks. Locate PCM instead of assuming 44 bytes.
    if (view.getUint32(24, true) !== fs || view.getUint16(22, true) !== 1 || view.getUint16(34, true) !== 16)
      throw Error('PCM');
    let offset = 12;
    while (view.getUint32(offset) !== 0x64617461) offset += 8 + view.getUint32(offset + 4, true);
    const length = view.getUint32(offset + 4, true) / 2;
    const clip = Float32Array.from({ length }, (_, i) => view.getInt16(offset + 8 + i * 2, true) / 32768);
    const tracks = id === 'sine' ? await (await fetch(assets + key + '.json')).json() : undefined;
    cache.set(key, { clip, tracks, en: key === 'en' });
  }
  return cache.get(key)!;
}
async function prepare() {
  const mine = ++token;
  const clip = speechIDs.includes(e.id) || id === 'mcgurk' ? await loadClip() : undefined;
  if (id === 'mcgurk' && m !== 2) {
    const k = +(m === 0 || m === 3);
    if (!faces.has(k)) {
      const img = new Image();
      img.src = assets + 'lips' + k + '.webp';
      await img.decode();
      faces.set(k, img);
    }
    if (mine === token) face = faces.get(k);
  }
  if (mine !== token) throw Error('Cancelled');
  data = clip;
  signals = route(render(e.id, p, m, data), ear);
  return signals;
}
function listen(random = false) {
  if (playing) {
    stop();
    return;
  }
  stop();
  notice();
  if (random) {
    m = (m + 1 + Math.floor(Math.random() * (e.conditions.length - 1))) % e.conditions.length;
    blind = true;
    $('#discovery').hidden = true;
    $('#insight').hidden = true;
  }
  if (revealed && $('.screen').getBoundingClientRect().top < 65)
    $('#room').scrollIntoView({ behavior: 'instant' });
  playing = true;
  signals = undefined;
  btn('#play').textContent = t('■ 停止', '■ Stop');
  $('#clock').textContent = '…';
  $('#caption').textContent = '';
  let lastFrame = -1;
  void play(
    prepare,
    (time, duration) => {
      const f = Math.floor(time * (av ? 60 : mode('still') ? 2 : 30));
      if (f === lastFrame) return;
      lastFrame = f;
      $('#clock').textContent = format(time) + ' / ' + format(duration);
      if (av || revealed) draw(time);
    },
    (complete) => {
      token++;
      playing = false;
      if (complete) heard = true;
      if (!complete) $('#clock').textContent = '0:00';
      if (complete && signals) $('#clock').textContent = format(signals[0].length / fs);
      if (blind) {
        blind = false;
        if (complete) notice('本轮条件 · ' + e.conditions[m][0], 'Condition · ' + e.conditions[m][1]);
      }
      if (complete && revealed) lastTime = 0;
      ui();
    },
  ).catch(() =>
    notice(
      '无法播放，请检查音频设备或重新加载素材。',
      'Unable to play. Check the output or reload the media.',
    ),
  );
}
btn('#play').onclick = () => listen();
btn('#again').onclick = () => {
  stop();
  listen();
};
btn('#blind').onclick = () => {
  stop();
  listen(true);
};
function judge(unknown: boolean) {
  if (!heard) return;
  stop();
  firstVoice = voice;
  unsure = unknown;
  judged = true;
  $('#response').textContent = report.value.trim();
  stamp();
  ui();
  if (!mode('hide')) btn('#reveal').focus({ preventScroll: true });
}
$('#judgement').onsubmit = (ev) => {
  ev.preventDefault();
  if (report.value.trim()) judge(false);
};
report.oninput = () => {
  btn('#submit').disabled = !heard || !report.value.trim();
};
btn('#unsure').onclick = () => judge(true);
btn('#reveal').onclick = () => {
  if (!judged || mode('hide')) return;
  stop();
  revealed = true;
  lastTime = 0;
  $('#clock').textContent = '0:00';
  ui();
  $('#room').scrollIntoView({ block: 'start' });
};
function refresh() {
  notice();
  stop();
  signals = undefined;
  $('#clock').textContent = '0:00';
  showSettings();
  void prepare()
    .then(() => draw(0))
    .catch((err) => {
      if (err.message !== 'Cancelled') notice('素材加载失败，请重试。', 'Media load failed. Please retry.');
    });
}
all('[data-condition]').forEach(
  (el) =>
    (el.onclick = () => {
      m = Number(el.dataset.condition);
      refresh();
    }),
);
all('[data-route]').forEach(
  (el) =>
    (el.onclick = () => {
      ear = el.dataset.route as Routing;
      refresh();
    }),
);
all('[data-voice]').forEach(
  (el) =>
    (el.onclick = () => {
      if (el.dataset.voice === voice) return;
      voice = el.dataset.voice!;
      if (revealed) refresh();
      else {
        reset();
        ui();
      }
    }),
);
input('#dial').oninput = (ev) => {
  stop();
  p = +(ev.target as HTMLInputElement).value;
  showSettings();
};
input('#dial').onchange = refresh;
plot.onclick = (ev) => {
  if (!revealed || blind) return;
  const rect = plot.getBoundingClientRect();
  const result = actions[e.id].act(
    (720 * (ev.clientX - rect.left)) / rect.width,
    (420 * (ev.clientY - rect.top)) / rect.height,
    m,
  );
  const [min, max, step] = e.range;
  if (result.p !== undefined)
    p = Math.max(min, Math.min(max, min + step * Math.round((result.p - min) / step)));
  if (result.m !== undefined) m = result.m;
  if (result.ear !== undefined) ear = result.ear;
  showSettings();
  stop();
  listen();
};
function defaults() {
  p = initial;
  m = 0;
  ear = 'stereo';
}
function reset() {
  notice();
  revealed = false;
  judged = false;
  heard = false;
  unsure = false;
  blind = false;
  stop();
  token++;
  defaults();
  signals = undefined;
  report.value = '';
  $('#response').textContent = $('#caption').textContent = '';
  $('#clock').textContent = '0:00';
  $('#cover').hidden = false;
  plot.hidden = true;
}
btn('#reset').onclick = () => {
  notice();
  defaults();
  refresh();
};
btn('#export').onclick = () => {
  const file = new Blob(
    [
      JSON.stringify(
        {
          exhibit: e.id,
          sourceRate: fs,
          stimulusLanguage: speechIDs.includes(e.id) ? voice : e.id === 'mcgurk' ? 'ba' : null,
          firstLanguage: speechIDs.includes(e.id) ? firstVoice : undefined,
          firstCondition: e.conditions[0],
          firstParameter: initial,
          condition: e.conditions[m],
          control: e.control,
          parameter: p,
          unit,
          ear,
          firstReport: $('#response').textContent,
          references: e.refs,
        },
        null,
        2,
      ),
    ],
    { type: 'application/json' },
  );
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'n3-' + id + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
window.addEventListener('keydown', (ev) => {
  if (
    ev.code === 'Space' &&
    !ev.repeat &&
    !$('dialog[open]') &&
    !(ev.target as Element).closest('input,textarea,button,a,summary,select')
  ) {
    ev.preventDefault();
    listen();
  }
});
document.addEventListener('museum-settings', ui);
new ResizeObserver(() => {
  if (!playing && signals) draw(lastTime);
}).observe($('.screen'));
ui();
