import { source, material, type Language } from './media';
import { collection, speechIDs, tour } from './catalog';
import { render, route, fs, fixedParameter, stimulusParameter, type Pair, type Input, type Routing } from './sound';
import { actions } from './touch';
import { paint } from './display';
import { stop, play } from './audio';
import { all, $, input, btn, t, mode, id, lang, translate, base, assets, stamp, notice } from './visit';

const e = collection.find((x) => x.id === id)!;
const [, , , initial, unit] = e.range;
const plot = $<HTMLCanvasElement>('#plot');
const report = $<HTMLTextAreaElement>('#report');
const av = e.h === 3;
let alternate = false;
let first: { voice: Language; alternate: boolean; m: number; p: number; ear: Routing } | undefined;
let p = initial,
  m = 0,
  ear: Routing = 'stereo',
  voice: Language = lang ? 'en' : 'zh';
let playing = false,
  heard = false,
  judged = false,
  revealed = false,
  blind = false;
let signals: Pair | undefined, data: Input | undefined, face: HTMLImageElement | undefined;
let token = 0,
  lastTime = 0,
  unsure = false;
const five = new URLSearchParams(location.search).get('tour') === '5';
const tourIndex = tour.indexOf(e.id);
function showSettings() {
  if (five && tourIndex >= 0) {
    $('#ordinal').textContent = '5 min · ' + (tourIndex + 1) + ' / ' + tour.length;
    const next = tour[tourIndex + 1];
    for (const link of all<HTMLAnchorElement>('#next, [data-open-next]')) {
      link.href = base + (next ? next + '/?tour=5' : '');
      if (!next) link.textContent = t('完成精选', 'Finish tour') + ' →';
    }
  }
  const available = id !== 'mcgurk' || voice === 'zh';
  const picker = $('#sample-picker');
  if (picker) {
    picker.hidden = !available;
    for (const el of all('[data-set]'))
      el.setAttribute('aria-pressed', String(Number(el.dataset.set) === Number(alternate)));
    $('#material-note').textContent =
      id === 'mcgurk'
        ? voice === 'en'
          ? t('英语演示 · ba-ba · 口型 B 未经音素标定', 'English demo · ba-ba · Mouth B is unlabelled')
          : (alternate ? 'pa' : 'ba') +
            t(
              ' 声音 · A 为原口型，B 为 ka 口型 · 同一普通话说话人',
              ' audio · A original, B ka · one Mandarin speaker',
            )
        : material(e.id, voice, alternate).startsWith('listening/')
          ? t('FLEURS 平行句切片 · 试测材料', 'FLEURS parallel excerpts · pilot material')
          : t('馆藏短片段 · 试测材料', 'Original short excerpts · pilot material');
  }
  const fixed = fixedParameter(e.id, m);
  const dial = input('#dial');
  dial.disabled = fixed !== undefined;
  dial.hidden = dial.disabled;
  dial.value = String(p);
  $('#setting').textContent = fixed === null
    ? t('本条件不适用', 'Not applicable')
    : (dial.disabled ? t('固定为 ', 'Fixed at ') : '') + (fixed ?? p) + (unit ? ' ' + unit : '');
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
  $('#reveal').hidden = mode('hide') || blind;
  $('#reveal').setAttribute('aria-expanded', String(revealed));
  $('#reveal').textContent = revealed
    ? t('收起原理 ↑', 'Hide explanation ↑')
    : t('看看原理 ↓', 'How it works ↓');
  $('#insight').hidden = $('#discovery').hidden = !revealed || blind;
  btn('#submit').disabled = !report.value.trim();
  if (unsure) $('#response').textContent = t('暂不确定', 'Unsure');
  btn('#play').textContent = playing
    ? t('■ 停止', '■ Stop')
    : heard
      ? t('▶ 重播', '▶ Replay')
      : t('▶ 播放', '▶ Play');
  showSettings();
  if (signals) draw(lastTime);
}
async function prepare() {
  const mine = ++token;
  const loaded = await source(assets, e.id, voice, alternate, m);
  const clip = loaded.input;
  if (mine === token) face = loaded.face;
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
    // Sample with replacement. Excluding the last condition makes a
    // two-condition exhibit entirely predictable.
    m = Math.floor(Math.random() * e.conditions.length);
    blind = true;
    $('#reveal').hidden = true;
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
      if (complete) {
        first ??= { voice, alternate, m, p, ear };
        heard = true;
        stamp();
      }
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
  unsure = unknown;
  judged = true;
  $('#response').textContent = report.value.trim();
  ui();
  if (!mode('hide')) btn('#reveal').focus({ preventScroll: true });
}
$('#judgement').onsubmit = (ev) => {
  ev.preventDefault();
  if (report.value.trim()) judge(false);
};
report.oninput = () => {
  btn('#submit').disabled = !report.value.trim();
};
btn('#unsure').onclick = () => judge(true);
btn('#reveal').onclick = () => {
  if (mode('hide') || blind) return;
  revealed = !revealed;
  if (!playing) lastTime = 0;
  ui();
  if (revealed && !signals && !playing) refresh();
  if (revealed && matchMedia('(max-width: 900px)').matches && !playing)
    $('#reveal').scrollIntoView({ block: 'start' });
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
function changeSample() {
  if (revealed) refresh();
  else {
    reset();
    ui();
  }
}
all('[data-set]').forEach(
  (el) =>
    (el.onclick = () => {
      const next = el.dataset.set === '1';
      if (next !== alternate) {
        alternate = next;
        changeSample();
      }
    }),
);
all('[data-voice]').forEach(
  (el) =>
    (el.onclick = () => {
      if (el.dataset.voice === voice) return;
      voice = el.dataset.voice as Language;
      alternate = false;
      changeSample();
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
  first = undefined;
  $<HTMLDetailsElement>('#notes').open = false;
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
          stimulusLanguage: speechIDs.includes(e.id) || e.id === 'mcgurk' ? voice : null,
          material: material(e.id, voice, alternate),
          firstMaterial: first ? material(e.id, first.voice, first.alternate) : null,
          firstLanguage: speechIDs.includes(e.id) || e.id === 'mcgurk' ? first?.voice : undefined,
          firstCondition: first ? e.conditions[first.m] : null,
          firstParameter: first ? stimulusParameter(e.id, first.p, first.m) : null,
          firstEar: first?.ear ?? null,
          condition: e.conditions[m],
          control: e.control,
          parameter: stimulusParameter(e.id, p, m),
          unit,
          ear,
          firstReport: judged ? $('#response').textContent : null,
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
