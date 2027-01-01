import { models, species, getScene, scenes, worlds, routes, sounds } from './catalog.ts';
import {
  action,
  group,
  condition,
  t,
  bi,
  toggleLang,
  lang,
  options,
  modelChoice,
  letter,
  check,
  sourceList,
  slider,
  readout,
} from './panels.ts';
import { defaults, pack, unpack, profile, clip, activate } from './settings.ts';
import { wave, analysis, graph, radar, animalGraph, field, lossChart, ageChart, thresholdAt } from './plots.ts';
import { distribution, type Result } from './models.ts';
import { voices, Player, decode, wav } from './player.ts';
import { fs, db } from '../lib/studio/core.ts';
import { excerpts } from '../museum/speech-data.ts';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const all = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(s));
const button = (id: string) => $('#' + id) as HTMLButtonElement;
const input = (id: string) => $('#' + id) as HTMLInputElement;
const canvas = (id: string) => $('#' + id) as HTMLCanvasElement;
const body = document.body,
  root = body.dataset.root!,
  base = body.dataset.base!;
const query = new URL(location.href).searchParams,
  route = routes.find((r) => r.path === body.dataset.route);
const world = route?.w ?? worlds[0];
const dialog = $<HTMLDialogElement>('dialog');
const player = new Player();
let showField = false,
  started = !!route,
  mode = 0,
  tab = 'model',
  editEar = 0,
  blind = false,
  caption = false,
  local: Float32Array | undefined,
  needPlay = false;
let kiosk = query.get('kiosk') === '1',
  silent = false,
  still = matchMedia('(prefers-reduced-motion:reduce)').matches;
function rememberPreference(key: string, value: boolean) {
  try {
    sessionStorage.setItem('n3:worlds:' + key, String(value));
  } catch {}
}
try {
  silent = sessionStorage.getItem('n3:worlds:silent') === 'true';
  still ||= sessionStorage.getItem('n3:worlds:still') === 'true';
} catch {}
const ear = query.get('ear'),
  model = ear && species.some((a) => a[0] === ear) ? ear : route?.model || world.model;
const fresh = () => defaults(route?.scene ?? world.scene, model);
let p = fresh();
let error = '';
try {
  // New links keep the settings in the fragment. Still accept earlier links.
  const cfg = new URLSearchParams(location.hash.slice(1)).get('cfg') ?? query.get('cfg');
  if (cfg !== null) p = unpack(cfg);
} catch {
  error = t('配置无效，使用默认值。', 'Invalid setup. Defaults restored.');
}
const scene = () => getScene(p.scene);
const active = () => p.slots[p.active];
const stampKey = 'n3:worlds:1';
let book = { seen: [] as string[], saved: [] as string[] };
try {
  if (!kiosk) {
    const data = JSON.parse(localStorage.getItem(stampKey) || '{}');
    for (const key of ['seen', 'saved'] as const)
      book[key] = worlds.map((w) => w.id).filter((id) => Array.isArray(data[key]) && data[key].includes(id));
  }
} catch {}
function save() {
  try {
    if (!kiosk) localStorage.setItem(stampKey, JSON.stringify(book));
  } catch {}
}
function mark() {
  if (!book.seen.includes(world.id)) {
    book.seen.push(world.id);
    save();
  }
}
function suffix() {
  const q = new URLSearchParams({ lang: t('zh', 'en') });
  if (kiosk) q.set('kiosk', '1');
  return '?' + q;
}
function url() {
  return body.dataset.canonical! + world.id + '/' + suffix() + '#cfg=' + encodeURIComponent(pack(p));
}
function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function modal(title: string, html: string) {
  $('#dialog-title').textContent = title;
  $('#modal').innerHTML = html + '<p role="status" id="notice"></p>';
  if (!dialog.open) dialog.showModal();
}
const notice = (s: string) => {
  if ($('#notice')) $('#notice').textContent = s;
};
function status(s: string) {
  $('#status').textContent = s;
}
let worker: Worker | undefined,
  job = 0,
  timer = 0,
  results: Result[] = [],
  ready = false,
  running = false;
function render(soon = 0) {
  ready = false;
  lastHeard = '';
  error = '';
  const id = ++job;
  clearTimeout(timer);
  status(t('正在计算声场…', 'Rendering scene…'));
  timer = window.setTimeout(async () => {
    try {
      const bank = !local && scene().speech ? await voices(base, t('zh', 'en')) : [];
      if (id !== job) return;
      if (running) {
        worker?.terminate();
        worker = undefined;
      }
      worker ??= new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' });
      running = true;
      worker.onmessage = ({ data }) => {
        running = false;
        if (id !== job || id !== data.id) return;
        if (data.error) {
          failed();
          return;
        }
        results = data.results;
        ready = true;
        if (needPlay || player.current) listen();
        updateOutput();
      };
      worker.onerror = () => {
        if (id !== job) return;
        worker?.terminate();
        worker = undefined;
        running = false;
        failed();
      };
      worker.postMessage({ id, p, media: { voices: bank, local } });
    } catch {
      if (id === job) failed();
    }
  }, soon);
}
function failed() {
  ready = false;
  halt();
  error = t('计算或录音加载失败。点击播放重试。', 'Render or media failed. Press play to retry.');
  status(error);
}
function halt(reset = true) {
  needPlay = false;
  player.stop(reset);
  state();
}
function state() {
  button('play').textContent = player.current || needPlay ? t('暂停', 'Pause') : t('▶ 播放', '▶ Play');
  button('loop').setAttribute('aria-pressed', String(p.loop));
  button('play').disabled = silent;
  button('project').textContent = document.fullscreenElement
    ? t('退出全屏', 'Exit full screen')
    : t('全屏', 'Full screen');
  button('stop').hidden = !started && !dialog.open;
  input('volume').value = String(Math.round(player.volume * 100));
  if (ready)
    status(
      silent
        ? t('静音浏览', 'Silent browsing')
        : !player.volume || results[p.active].energy < 1e-8
          ? t('此条件无输出，请检查静音与声源。', 'Silent output. Check sources.')
          : t('耳机 · 低音量 · 不适即停 · 非测听', 'Headphones · low volume · stop if uncomfortable · no hearing test'),
    );
  updateTime();
}
let lastHeard = '';
function stimulus() {
  return t('zh', 'en') + pack(p);
}
function canScore() {
  return ready && !silent && player.volume > 0 && active() !== 'sonify' &&
    results[p.active].energy * results[p.active].scale >= 1e-8 && lastHeard === stimulus();
}
function sourceSnr(r: Result) {
  return t('源端信噪比 ', 'Source SNR ') + (r.snr == null ? '—' : r.snr.toFixed(1) + ' dB');
}
function listen() {
  if (silent || !ready || !player.context) return;
  player.loop = p.loop;
  player.play(results[p.active]);
  lastHeard = player.volume ? stimulus() : '';
  needPlay = false;
  if (lastHeard && results[p.active].energy > 0) mark();
  state();
}
async function play() {
  if (silent) return;
  if (player.current || needPlay) {
    halt(false);
    return;
  }
  needPlay = true;
  state();
  try {
    await player.unlock();
    if (!needPlay) return;
    if (ready) listen();
    else if (error) render();
  } catch {
    failed();
  }
}
player.ended = () => state();
function updateTime() {
  const sec = player.time(),
    length = results[p.active]?.ears[0].length || fs * 6;
  const pos = clip((sec * fs) / length, 0, 1);
  $('#studio').style.setProperty('--pos', pos * 100 + '%');
  $('#clock').textContent = sec.toFixed(1) + ' s';
  input('seek').value = String(Math.round(pos * 1000));
  if (showField && !still) projectField();
  const pin = $('.pin.active');
  if (pin && !still) {
    const x = results[p.active]?.input;
    let sum = 0;
    if (x && player.current) for (let i = 0; i < 160; i++) sum += Math.abs(x[Math.floor(sec * fs) + i] || 0);
    pin.style.setProperty('--amplitude', String(Math.min(2, sum * 0.22)));
  }
}
setInterval(() => {
  if (player.current && !document.hidden) updateTime();
}, 60);
function updateOutput() {
  if (!ready) return;
  const r = results[p.active];
  wave(canvas('wave'), r.ears[0], r.scale);
  all('.lane canvas').forEach((el, i) => wave(el as HTMLCanvasElement, results[i].ears[0], results[i].scale));
  const plots = $('#analysis');
  plots.innerHTML = '';
  if (!blind && (mode === 2 || tab === 'science' || r.trace)) {
    for (const [i, a] of results.entries()) {
      const snr = a.model === 'sonify' ? '' : ' · ' + sourceSnr(a);
      plots.insertAdjacentHTML(
        'beforeend',
        '<h2>' +
          letter(i) +
          ' · ' +
          bi(models[a.model]) +
          '</h2><p>' +
          t('双耳 RMS', 'Stereo RMS') +
          ' ' +
          (a.energy ? db(a.energy * a.scale).toFixed(1) + ' dBFS' : '−∞') +
          snr +
          ' · ' +
          t('输出 R/L', 'Output R/L') +
          ' ' +
          balance(a) +
          '</p>',
      );
      analysis(plots, a, t);
    }
    plots.insertAdjacentHTML(
      'beforeend',
      '<p>' +
        t(
          '语谱与频带图中，横轴为整段时间，频率自下而上，暖色表示更强。选峰时序只放大起始有声段的 40 ms。',
          'Spectral plots span the clip. Frequency increases upwards and warm colors indicate greater magnitude. Selection timing shows only the first active 40 ms.',
        ) +
        '</p>',
    );
  }
  state();
}
function balance(r: Result) {
  const power = r.ears.map((a) => a.reduce((v, x) => v + x * x, 0));
  return power[0] && power[1] ? (10 * Math.log10(power[1] / power[0])).toFixed(1) + ' dB' : '—';
}
function header() {
  $('#lang').textContent = t('EN', '中文');
  body.classList.toggle('in-session', started);
  body.classList.toggle('exhibit', kiosk);
  body.classList.toggle('still', still);
  if ($('#landing')) $('#landing').hidden = started;
  if (started) button('stop').hidden = false;
  $('#studio').hidden = !started;
  $('.faces')?.style.setProperty('--portraits', 'url("' + base + 'worlds/ears.webp")');
  body.style.setProperty('--portraits', 'url("' + base + 'worlds/ears.webp")');
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    if (a.pathname.startsWith(root) && !a.hash) {
      const dest = new URL(a.href);
      dest.searchParams.set('lang', t('zh', 'en'));
      if (kiosk) dest.searchParams.set('kiosk', '1');
      else dest.searchParams.delete('kiosk');
      a.href = dest.href;
    }
  }
  if (!started) return;
  $('#number').textContent = '0' + (worlds.indexOf(world) + 1) + ' / 08  ·  ' + world.name[1].toUpperCase();
  $('#title').textContent = bi(world.name);
  $('#question').textContent = bi(world.question);
  $('#mode').innerHTML = options(
    lang ? ['Explore', 'Teach', 'Research'] : ['大众模式', '教学模式', '研究模式'],
    mode,
  );
  button('favorite').textContent = book.saved.includes(world.id) ? '★' : '☆';
  button('project').hidden = !document.fullscreenEnabled;
  button('favorite').ariaLabel = t('收藏世界', 'Save world');
  $('#lesson').innerHTML =
    mode === 1
      ? '<div class="note">' +
        t(
          '① 先听 A　② 只改一项，再听 B　③ 记录你失去或获得的线索。',
          '① Listen to A. ② Change one factor and hear B. ③ Name a lost or gained cue.',
        ) +
        '<details><summary>' +
        t('揭示课堂提示', 'Reveal teaching note') +
        '</summary><p>' +
        bi(world.answer) +
        '</p></details></div>'
      : '';
}
function projectField() {
  const el = canvas('field');
  el.hidden = !showField || hidden;
  $('#points').hidden = showField;
  button('view3d').hidden = hidden;
  button('view3d').setAttribute('aria-pressed', String(showField));
  if (!el.hidden) field(el, p, still ? 0 : player.time(), !still && !!player.current, !!local);
}
function markers() {
  projectField();
  const s = scene();
  $<HTMLImageElement>('#backdrop').src = base + 'worlds/' + s.id + '.webp';
  $('#pickScene').textContent = bi(s.name) + ' ⌄';
  $('#points').innerHTML = hidden
    ? ''
    : (local ? ['local'] : s.tracks)
        .map((id, i) => {
          const [x, y] = local ? [50, 50] : s.xy[i];
          const on = i === p.target;
          return (
            '<button style="--x:' +
            clip(x, 16, 84) +
            '%;--y:' +
            y +
            '%" class="pin ' +
            (on ? 'active' : '') +
            '" aria-pressed="' +
            on +
            '" data-go="track:' +
            i +
            '"><i></i>' +
            bi(sounds[id]) +
            (p.tracks[i].mute ? ' ×' : p.solo === i ? ' ◎' : '') +
            '</button>'
          );
        })
        .join('');
  $('#caption').textContent =
    caption && !local && s.speech && p.target < 3
      ? excerpts[(p.take + p.target) % 3].text.join(' · ')
      : local
        ? t('本地音频 · 不上传', 'Local audio · private')
        : hidden
          ? t('声源已隐藏', 'Source hidden')
          : '';
}
function lanes() {
  canvas('wave').style.visibility = blind ? 'hidden' : 'visible';
  $('#paths').innerHTML = p.slots
    .map(
      (_, i) =>
        '<div class="lane ' +
        (p.active === i ? 'active' : '') +
        '">' +
        action('lane:' + i, letter(i), p.active === i) +
        (blind
          ? '<span>' + t('条件', 'Condition') + ' ' + letter(i) + '</span>'
          : modelChoice(p, i) +
            '<canvas width="280" height="62" aria-hidden="true" data-go="lane:' +
            i +
            '"></canvas>') +
        '</div>',
    )
    .join('');
  $('#compareTools').innerHTML =
    (blind
      ? ''
      : (p.slots.length < 4
          ? action('add', t('＋ 添加', '＋ Add')) + action('clone', t('复制当前', 'Duplicate'))
          : '') + (p.slots.length > 2 ? action('remove', t('− 移除', '− Remove')) : '')) +
    check('match', t('匹配双耳能量', 'Match energy'), p.match);
  $('#limits').textContent =
    (blind
      ? t('切换字母，揭示后查看条件。', 'Switch letters. Reveal to see conditions.')
      : bi(world.answer)) +
    ' ' +
    (p.match
      ? t('匹配双耳 RMS 会改变电平差，不能保证等响。请勿为听清弱声调高音量。', 'RMS matching changes level differences and cannot ensure equal loudness. Keep volume low.')
      : t('共用峰值余量，保留电平差。', 'Shared headroom preserves level differences.'));
  button('blind').textContent = blind ? t('揭示', 'Reveal') : t('盲听', 'Blind');
  $('#blind').setAttribute('aria-pressed', String(blind));
  for (const el of [$('#build'), $('#input'), $('#analysis'), $('#share')]) el.hidden = blind;
}
let hidden = false,
  guess = 0,
  effort = 5;
const errors: number[] = [],
  attempts: string[] = [];
function tasks() {
  return (
    group(
      action(
        'locate',
        hidden ? t('揭晓方向', 'Reveal bearing') : t('藏起声源，开始定位', 'Hide source and locate'),
        hidden,
      ),
      action('restaurant', t('餐厅听辨', 'Restaurant challenge')),
      action('simplify', t('四通道听辨', 'Four-channel challenge')),
    ) +
    (hidden
      ? slider('guess', t('猜测方位（正前为 0°，右为正，以转头前为准）', 'Bearing before turning (front 0°, right positive)'), guess, '°', [-180, 180, 1]) +
        group(p.lock ? t('已固定朝前', 'Facing forward') : slider('head', t('转头', 'Turn head'), p.head, '°'))
      : '') +
    (errors.length
      ? '<p>' +
        t('实际绝对角误差', 'Absolute angular errors') +
        '　' +
        errors.join('° · ') +
        '°</p><div class="log">' +
        errors.map((v) => '<i style="height:' + Math.max(2, (v / 180) * 75) + 'px"></i>').join('') +
        '</div>'
      : '') +
    (scene().speech && p.target < 3 && !local && !hidden
      ? '<p>' +
        t(
          '选出目标说话人的关键词。费力程度从 0（毫不费力）到 10（极其费力），仅作当下自评。回答只保留在本页。',
          'Pick the target keyword. Rate effort now from 0 (none) to 10 (extreme). Answers stay on this page.',
        ) +
        '</p>' +
        slider('effort', t('费力程度', 'Effort'), effort, ' / 10', [0, 10, 1]) +
        group(
          ...(lang ? ['wheels', 'swimming', 'forests'] : ['铁轮', '游回来', '木材']).map((v, i) =>
            action('answer:' + i, v),
          ),
          action('next', t('下一句', 'Next')),
        )
      : '') +
    '<p>' +
    attempts.slice(-8).join('<br>') +
    '</p><p>' +
    t('体验记录只用于自我比较，不作诊断或排名。', 'For exploration only. No diagnosis or ranking.') +
    '</p>'
  );
}
function tabs() {
  const items = [
    ['model', '听觉身份', 'Hearing'],
    ['scene', '声源与空间', 'Sources & space'],
    ['tasks', '探索任务', 'Missions'],
    ['science', '算法与证据', 'Methods'],
  ];
  $('#tabs').innerHTML = items.map(([id, zh, en]) => action('tab:' + id, t(zh, en), tab === id)).join('');
  $('#panel').innerHTML = blind
    ? '<p>' + t('盲听期间隐藏模型和图表。', 'Models and plots hidden during blind listening.') + '</p>'
    : tab === 'tasks'
      ? tasks()
      : condition(p, world, tab, !!local, editEar);
  refreshGraphs();
}
function refreshGraphs() {
  projectField();
  if ($('#readout')) $('#readout').innerHTML = readout(p, $('#radar') ? 'scene' : tab);
  if ($('#audioPlot')) graph(canvas('audioPlot'), [p.right, p.left], lossChart, 'ears');
  const d = distribution(p);
  if ($('#agePlot')) {
    canvas('agePlot').hidden = !d;
    if (d) graph(canvas('agePlot'), d, ageChart, 'population', p.quantile);
  }
  if ($('#orca')) animalGraph(canvas('orca'));
  if ($('#radar')) radar(canvas('radar'), p);
}
function show(recompute = true) {
  header();
  if (!started) return;
  markers();
  lanes();
  tabs();
  // Invalidate the previous render before state() reads a newly added lane.
  if (recompute) render();
  state();
  if (!recompute) updateOutput();
}
function switchLane(i: number) {
  activate(p, i);
  if (ready && player.current) listen();
  show(false);
}
function changeModel(id: string) {
  if (!Object.hasOwn(models, id)) return;
  if ((id === 'raw' || active() === 'raw') && p.slots.includes(id)) {
    switchLane(p.slots.indexOf(id));
    return;
  }
  if (p.active === 0 && p.slots[0] === 'raw') activate(p, 1);
  p.slots[p.active] = id;
  tab = 'model';
  show();
}
function loadScene(id: string) {
  const d = defaults(id, active());
  Object.assign(p, {
    tracks: d.tracks,
    scene: id,
    room: d.room,
    decay: d.decay,
    target: 0,
    solo: -1,
    x: 0,
    z: 0,
    head: 0,
    separation: 50,
    talkers: 2,
  });
  hidden = false;
  local = undefined;
  caption = false;
  if (!started) {
    location.href = root + 'scene/' + id + '/' + suffix();
    return;
  }
  dialog.close();
  show();
}
function gallery() {
  modal(
    t('声音场景库', 'Sound scenes'),
    '<div class="scene-gallery">' +
      scenes
        .map(
          (s) =>
            '<button data-go="scene:' +
            s.id +
            '"><img src="' +
            base +
            'worlds/' +
            s.id +
            '.webp" alt="">' +
            bi(s.name) +
            '</button>',
        )
        .join('') +
      '</div>',
  );
}
function prefs() {
  modal(
    t('试听设置', 'Listening settings'),
    '<p>' +
      t(
        '先把设备音量调低，佩戴耳机。数字电平不等于耳旁声压。不要为寻找不易听见的信号提高音量。不适时按 Esc 停止。',
        'Start with low device volume and headphones. Digital level is not ear SPL. Never turn up to find a faint signal. Esc stops sound.',
      ) +
      '</p>' +
      group(
        action('test:0', t('检查左声道', 'Check left channel')),
        action('test:1', t('检查右声道', 'Check right channel')),
        action('stop', t('急停', 'Stop')),
      ) +
      group(
        check('silent', t('静音浏览', 'Silent'), silent),
        check('still', t('减少动态', 'Less motion'), still),
        check('kiosk', t('展览模式', 'Exhibition'), kiosk),
      ) +
      '<p>' +
      t(
        '展览模式下 3 分钟无操作将清除本次临时数据并返回入口。快捷键 空格播放，1–4 切换。',
        'Exhibition mode resets temporary data after 3 idle minutes. Space plays, 1–4 switch.',
      ) +
      '</p>',
  );
}
function audioDialog() {
  modal(
    t('我的声音', 'My audio'),
    '<p>' +
      t(
        '在本机解码，取前 6 秒，转为 16 kHz 单声道，最大 24 MB。只处理有权使用的文件。录音最长 6 秒，关闭窗口取消。',
        'Decoded locally, first 6 s, 16 kHz mono, max 24 MB. Use authorized files only. Recording stops after 6 seconds. Close to cancel.',
      ) +
      '</p><input type="file" id="file" accept="audio/*"/>' +
      group(
        action('record', t('录音', 'Record')),
        action('forget', t('移除本地声音', 'Clear local clip')),
        action('export', t('导出当前 WAV', 'Save current WAV')),
      ) +
      '<p>' +
      t(
        '站内语句导出需随附署名，WAV 包含监听增益。不得作为测试信号。',
        'Include speech credits with redistribution. WAV includes monitor gain. Not for testing.',
      ) +
      ' <a href="' +
      base +
      'museum/credits.txt">FLEURS · CC BY 4.0 ↗</a></p>',
  );
}
let recorder: MediaRecorder | undefined,
  stream: MediaStream | undefined,
  token = 0;
function cancelMic() {
  ++token;
  if (recorder?.state === 'recording') recorder.stop();
  stream?.getTracks().forEach((track) => track.stop());
  recorder = undefined;
  stream = undefined;
}
async function importClip(file: Blob, id: number) {
  try {
    const x = await decode(file);
    if (!x.length || x.every((v) => Math.abs(v) < 1e-7)) throw Error();
    if (id !== token) return;
    local = x;
    halt();
    p.solo = -1;
    p.target = 0;
    p.tracks[0].mute = false;
    p.tracks[0].vol = 100;
    dialog.close();
    tab = 'model';
    show();
  } catch {
    if (id === token) notice(t('无法读取，请检查格式、大小或静音。', 'Check file format, size or silence.'));
  }
}
async function record() {
  if (recorder?.state === 'recording') {
    recorder.stop();
    return;
  }
  cancelMic();
  halt();
  const id = token;
  try {
    const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (id !== token) {
      mic.getTracks().forEach((a) => a.stop());
      return;
    }
    stream = mic;
    const rec = (recorder = new MediaRecorder(mic)),
      parts: Blob[] = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    rec.onstop = () => {
      mic.getTracks().forEach((a) => a.stop());
      if (id === token) void importClip(new Blob(parts, { type: rec.mimeType }), id);
    };
    rec.start();
    notice(t('正在录音… 再点一次结束。', 'Recording… Tap again to finish.'));
    setTimeout(() => {
      if (rec.state === 'recording') rec.stop();
    }, 6000);
  } catch {
    cancelMic();
    notice(
      t(
        '录音需要 HTTPS 或 localhost、麦克风许可及浏览器支持。',
        'Recording needs HTTPS or localhost, microphone permission and browser support.',
      ),
    );
  }
}

async function passport(share = false) {
  const link = share ? url() : body.dataset.canonical! + suffix();
  modal(
    share ? t('分享配置', 'Share setup') : t('探索护照', 'Passport'),
    '<p>' +
      t('已聆听', 'Heard') +
      ' ' +
      book.seen.length +
      ' / 8 · ' +
      t('收藏', 'Saved') +
      ' ' +
      book.saved.length +
      '</p>' +
      (share
        ? '<textarea readonly id="link" rows="2" aria-label="URL"></textarea><p>' +
          t(
            '链接和二维码包含设置，可能含年龄组、性别分组和两耳听阈。请只分享虚构示例。使用站点正式地址，不含本地音频、回答或收藏。',
            'Links and QR codes may include age, sex group and thresholds for both ears. Share fictional examples only. Uses the canonical site URL. No local clips, answers or favorites.',
          ) +
          '</p>'
        : group(
            ...worlds.map(
              (w) =>
                '<a class="btn" href="' +
                root +
                w.id +
                '/' +
                suffix() +
                '">' +
                (book.seen.includes(w.id) ? '✓ ' : '') +
                bi(w.name) +
                (book.saved.includes(w.id) ? ' ★' : '') +
                '</a>',
            ),
          )) +
      '<canvas width="1040" height="640" id="card" aria-label="听觉旅行纪念卡 / Journey card"></canvas>' +
      group(
        action('card', t('保存纪念卡', 'Save card')),
        share ? action('copy', t('复制链接', 'Copy link')) : action('clear', t('清空护照', 'Clear passport')),
      ),
  );
  if (share) $<HTMLTextAreaElement>('#link').value = link;
  const card = canvas('card'),
    ctx = card.getContext('2d')!;
  try {
    const [qr, pic] = await Promise.all([
      import('qrcode'),
      (async () => {
        const a = new Image();
        a.src = base + 'worlds/' + (started ? p.scene : 'owl') + '.webp';
        await a.decode();
        return a;
      })(),
    ]);
    ctx.drawImage(pic, 0, 0, 1040, 640);
    const gradient = ctx.createLinearGradient(0, 0, 0, 640);
    gradient.addColorStop(0, '#0518147f');
    gradient.addColorStop(1, '#031611f5');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1040, 640);
    ctx.fillStyle = '#ffdda8';
    ctx.font = '36px Georgia';
    ctx.fillText('n³  Hearing Worlds', 54, 73);
    const headline = started ? bi(world.name) : t('同一个世界，千万种听法。', 'One World. Countless Ways to Hear.');
    const maxWidth = 588;
    ctx.font = '55px Georgia,SimSun';
    ctx.fillStyle = 'white';
    if (ctx.measureText(headline).width > maxWidth && headline.includes(' ')) {
      const words = headline.split(' ');
      let line = words.shift()!;
      while (words.length > 1 && ctx.measureText(line + ' ' + words[0]).width <= maxWidth)
        line += ' ' + words.shift();
      ctx.fillText(line, 54, 280, maxWidth);
      ctx.fillText(words.join(' '), 54, 344, maxWidth);
    } else ctx.fillText(headline, 54, 344, maxWidth);
    ctx.font = '28px Segoe UI,Microsoft YaHei';
    ctx.fillText(
      started ? bi(scene().name) + ' · ' + bi(models[active()]) : t('我的听觉旅行', 'My sound journey'),
      54,
      403,
      maxWidth,
    );
    ctx.fillText(
      book.seen.length + ' / 8　' + t('已探索', 'explored') + '　·　' + book.saved.length + ' ★',
      54,
      477,
    );
    worlds.forEach((w, i) => {
      ctx.strokeStyle = '#ffe4be';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(78 + i * 65, 555, 22, 0, 7);
      if (book.seen.includes(w.id)) {
        ctx.fillStyle = '#ffe4be';
        ctx.fill();
      }
      ctx.stroke();
    });
    const q = document.createElement('canvas');
    await qr.default.toCanvas(q, link, { width: 320, margin: 4, errorCorrectionLevel: 'L' });
    ctx.drawImage(q, 685, 290, 320, 320);
    card.dataset.ok = '1';
  } catch {
    notice(t('无法生成二维码。可复制配置链接。', 'QR unavailable. Copy the settings link instead.'));
  }
}
function setKiosk(on: boolean) {
  kiosk = on;
  const u = new URL(location.href);
  if (on) {
    u.searchParams.set('kiosk', '1');
    book = { seen: [], saved: [] };
  } else u.searchParams.delete('kiosk');
  history.replaceState(null, '', u);
  header();
  idle();
}
let timeout = 0;
function idle() {
  clearTimeout(timeout);
  if (kiosk)
    timeout = window.setTimeout(() => {
      emergency();
      local = undefined;
      rememberPreference('silent', false);
      rememberPreference('still', false);
      location.replace(root + suffix());
    }, 180000);
}
function emergency() {
  halt();
  cancelMic();
  if (dialog.open) dialog.close();
  state();
}
function changeTrack(i: number) {
  p.target = i;
  if (p.solo >= 0) p.solo = i;
  caption = false;
  if (
    !hidden &&
    tab !== 'tasks' &&
    !(scene().speech && i < 3 && ['party', 'future'].includes(world.id) && tab === 'model')
  )
    tab = 'scene';
  show();
}
function go(key: string) {
  const [cmd, arg] = key.split(':'),
    n = Number(arg);
  switch (cmd) {
    case 'view3d':
      showField = !showField;
      projectField();
      if (showField) {
        tab = 'scene';
        tabs();
      }
      break;
    case 'stop':
      emergency();
      break;
    case 'close':
      dialog.close();
      break;
    case 'directory':
      $('#atlas').scrollIntoView();
      break;
    case 'book':
      void passport();
      break;
    case 'share':
      void passport(true);
      break;
    case 'favorite':
      book.saved = book.saved.includes(world.id)
        ? book.saved.filter((x) => x !== world.id)
        : [...book.saved, world.id];
      save();
      header();
      break;
    case 'clear':
      book = { seen: [], saved: [] };
      save();
      header();
      void passport();
      break;
    case 'copy': {
      const field = $<HTMLTextAreaElement>('#link');
      field.select();
      navigator.clipboard
        ?.writeText(field.value)
        .then(() => notice(t('已复制', 'Copied')))
        .catch(() => notice(t('请复制选中文本', 'Copy the selected text')));
      break;
    }
    case 'card':
      if (canvas('card').dataset.ok)
        canvas('card').toBlob((file) => {
          if (file) download(file, 'n3-worlds.png');
        });
      break;
    case 'prefs':
      prefs();
      break;
    case 'credits':
      modal(
        t('依据与许可', 'Sources & credits'),
        '<p>' +
          t(
            '图像由 OpenAI 图像工具生成，地点和人物为艺术示意。自然声、物体声与探针均为本站合成。中英语句来自 Google FLEURS，已剪辑、调平和混音，CC BY 4.0。年龄数据来自 Humes，CC BY-NC 4.0。',
            'OpenAI-generated scenes and portraits are illustrative. Nature, objects and probes are synthesized. Edited, leveled and mixed Google FLEURS speech, CC BY 4.0. Humes data, CC BY-NC 4.0.',
          ) +
          ' <a href="' +
          base +
          'museum/credits.txt">FLEURS ↗</a></p>' +
          sourceList(),
      );
      break;
    case 'test':
      if (!silent) {
        halt();
        const id = ++token;
        player
          .unlock()
          .then(() => {
            if (id === token && dialog.open) player.check(n);
          })
          .catch(() => notice(t('无法播放', 'Playback failed')));
      }
      break;
    case 'lang':
      toggleLang();
      {
        const u = new URL(location.href);
        u.searchParams.set('lang', t('zh', 'en'));
        history.replaceState(null, '', u);
      }
      show(scene().speech && !local);
      break;
    case 'scenes':
    case 'pickScene':
      gallery();
      break;
    case 'scene':
      loadScene(arg);
      break;
    case 'reset':
      halt();
      showField = false;
      p = fresh();
      hidden = blind = caption = false;
      tab = 'model';
      local = undefined;
      show();
      break;
    case 'play':
      void play();
      break;
    case 'loop':
      p.loop = !p.loop;
      player.loop = p.loop;
      if (player.current) player.current.node.loop = p.loop;
      state();
      break;
    case 'input':
      audioDialog();
      break;
    case 'forget':
      local = undefined;
      halt();
      dialog.close();
      show();
      break;
    case 'record':
      void record();
      break;
    case 'export':
      if (ready) download(wav(results[p.active], player.volume), 'n3-' + p.scene + '-' + active() + '.wav');
      else notice(t('等待计算完成', 'Wait for render'));
      break;
    case 'config':
      download(new Blob([pack(p)], { type: 'application/json' }), 'n3-worlds.json');
      break;
    case 'project':
      if (document.fullscreenElement) void document.exitFullscreen();
      else
        document.documentElement
          .requestFullscreen?.()
          .catch(() => status(t('浏览器不支持全屏', 'Full screen unavailable')));
      break;
    case 'lane':
      switchLane(n);
      break;
    case 'model':
      changeModel(arg);
      break;
    case 'clone':
      if (p.slots.length < 4) {
        p.slots.push(active());
        activate(p, p.slots.length - 1);
        show();
      }
      break;
    case 'add':
      if (p.slots.length < 4) {
        p.slots.push(['loss', 'wdrc', 'noise', 'mono', 'raw'].find((x) => !p.slots.includes(x))!);
        show();
      }
      break;
    case 'remove':
      if (p.slots.length > 2) {
        if (p.active === p.slots.length - 1) activate(p, p.active - 1);
        p.slots.pop();
        p.variants.length = p.slots.length;
        show();
      }
      break;
    case 'blind': {
      blind = !blind;
      caption = false;
      if (blind) {
        for (let j = p.slots.length - 1; j > 0; j--) {
          const k = Math.floor(Math.random() * (j + 1));
          [p.slots[k], p.slots[j]] = [p.slots[j], p.slots[k]];
          [p.variants[k], p.variants[j]] = [p.variants[j] ?? null, p.variants[k] ?? null];
          if (p.active === k) p.active = j;
          else if (p.active === j) p.active = k;
        }
        activate(p, 0);
      }
      show();
      break;
    }
    case 'build':
      changeModel('custom');
      break;
    case 'tab':
      if (hidden && arg !== 'tasks') hidden = false;
      tab = arg;
      markers();
      tabs();
      updateOutput();
      break;
    case 'track':
      changeTrack(n);
      break;
    case 'mute':
      p.tracks[p.target].mute = !p.tracks[p.target].mute;
      show();
      break;
    case 'solo':
      p.solo = p.solo === p.target ? -1 : p.target;
      show();
      break;
    case 'all':
      p.solo = -1;
      p.talkers = 2;
      p.tracks.forEach((x) => (x.mute = false));
      show();
      break;
    case 'ear':
      editEar = n;
      tabs();
      break;
    case 'preset':
      Object.assign(p, profile(n), { atten: true });
      changeModel('loss');
      break;
    case 'caption':
      caption = !caption;
      markers();
      break;
    case 'next':
      p.take = (p.take + 1) % 3;
      caption = false;
      show();
      break;
    case 'story':
      p.story = n;
      caption = n === 2;
      changeModel(n ? 'extract' : 'focus');
      break;
    case 'restaurant':
    case 'simplify': {
      tab = 'tasks';
      if (cmd === 'restaurant' && active() === 'sonify') {
        const ref = p.slots.indexOf('raw');
        if (ref >= 0) activate(p, ref);
        else p.slots[p.active] = 'raw';
      }
      if (cmd === 'simplify') {
        if (p.active === 0) activate(p, 1);
        p.channels = 4;
        p.peaks = 4;
        p.slots[p.active] = 'noise';
      }
      loadScene('restaurant');
      break;
    }
    case 'locate': {
      if (!hidden) {
        if (silent) {
          status(t('请先退出静音浏览。', 'Turn off silent browsing to play.'));
          break;
        }
        // A mapped probe alone has no spatial waveform. Locate the scene signal.
        if (active() === 'sonify') {
          const ref = p.slots.indexOf('raw');
          if (ref < 0) {
            status(t('定位需要选择场景音轨，例如原声。', 'Choose a scene signal such as Original.'));
            break;
          }
          activate(p, ref);
        }
        hidden = true;
        lastHeard = '';
        p.solo = p.target;
        p.tracks[p.target].mute = false;
        p.tracks[p.target].vol ||= 100;
        p.tracks[p.target].az = Math.round(Math.random() * 360 - 180);
        p.x = p.z = p.head = guess = 0;
        caption = false;
        show();
        if (!player.current && !needPlay) void play();
      } else {
        if (!canScore()) {
          status(t('请先聆听可用信号。', 'Listen to an audible signal first.'));
          break;
        }
        const actual = p.tracks[p.target].az;
        errors.push(Math.abs(((guess - actual + 540) % 360) - 180));
        hidden = false;
        attempts.push(t('实际', 'Actual') + ' ' + actual + '° · ' + t('猜测', 'Guess') + ' ' + guess + '°');
        markers();
        tabs();
      }
      break;
    }
    case 'answer': {
      if (
        !canScore() ||
        !p.tracks[p.target].vol ||
        p.tracks[p.target].mute ||
        (p.solo >= 0 && p.solo !== p.target)
      ) {
        status(t('请先聆听。', 'Listen first.'));
        break;
      }
      const j = (p.take + p.target) % 3;
      attempts.push(
        (n === j ? '✓ ' : '× ') +
          excerpts[j].text[lang] +
          ' · ' +
          effort +
          '/10 · ' +
          bi(models[active()]) +
          ' · ' +
          sourceSnr(results[p.active]),
      );
      tabs();
      break;
    }
  }
}
function control(el: HTMLInputElement, key: string) {
  const val = el.type === 'checkbox' ? el.checked : Number(el.value);
  const number = Number(val);
  if (el.previousElementSibling?.tagName === 'OUTPUT')
    el.previousElementSibling.textContent = val + ' ' + el.dataset.u;
  if (key === 'silent') {
    silent = !!val;
    lastHeard = '';
    rememberPreference('silent', silent);
    // Stop all sources without closing the settings dialog under the user's focus.
    halt();
    cancelMic();
    return;
  }
  if (key === 'still') {
    still = !!val;
    rememberPreference('still', still);
    header();
    return;
  }
  if (key === 'kiosk') {
    setKiosk(!!val);
    return;
  }
  if (key === 'take') {
    caption = false;
    markers();
  }
  if (key === 'effort') {
    effort = number;
    return;
  }
  if (key === 'guess') {
    guess = number;
    return;
  }
  if (key.startsWith('hl')) p[editEar ? 'right' : 'left'][Number(key.slice(2))] = number;
  else if (['az', 'dist', 'el', 'vol', 'block'].includes(key))
    Object.assign(p.tracks[p.target], { [key]: val });
  else if (Object.hasOwn(p, key)) Object.assign(p, { [key]: val });
  else return;
  if (key === 'channels') {
    p.peaks = Math.min(p.peaks, number);
    p.dead = Math.min(p.dead, number);
  }
  if (key === 'separation')
    for (const [i, tr] of p.tracks.entries()) if (i < 3) tr.az = number * [0, -1, 1][i];
  refreshGraphs();
  render(el.type === 'range' ? 115 : 0);
  if (el.type !== 'range') {
    if (key === 'match') lanes();
    else tabs();
  }
}
function pointer(e: PointerEvent) {
  const el = e.target as HTMLCanvasElement;
  if (!el.matches('#audioPlot,#radar,#field') || (el.id === 'field' && !$('[data-k=az]'))) return;
  if (e.type === 'pointerdown') el.setPointerCapture(e.pointerId);
  else if (!el.hasPointerCapture(e.pointerId)) return;
  const rect = el.getBoundingClientRect(),
    x = ((e.clientX - rect.left) / rect.width) * el.width,
    y = ((e.clientY - rect.top) / rect.height) * el.height;
  const set = (k: string, n: number) => {
    const input = $<HTMLInputElement>('[data-k="' + k + '"]');
    input.value = String(n);
    control(input, k);
  };
  if (el.id === 'field') {
    set('az', clip(Math.round(360 * (x / el.width - 0.5)), -180, 180));
    set('el', clip(Math.round(150 * (0.5 - y / el.height)), -75, 75));
  } else if (el.id === 'audioPlot') {
    const { index, value } = thresholdAt(x, y);
    set('hl' + index, value);
  } else {
    set('az', Math.round((Math.atan2(x - 300, 300 - y) * 180) / Math.PI));
    set('dist', Math.hypot(x - 300, y - 300) / 16 / Math.cos((p.tracks[p.target].el * Math.PI) / 180));
  }
}
document.addEventListener('pointerdown', pointer);
document.addEventListener('pointermove', pointer);
document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('button,[data-go]');
  if (!el || !el.closest('#main')) return;
  if (el.dataset.start) {
    if (silent) needPlay = false;
    started = true;
    history.pushState(null, '', root + world.id + '/' + suffix());
    show();
    window.scrollTo(0, 0);
    if (!silent) void play();
    return;
  }
  go(el.dataset.go || el.id);
});
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.k) control(el, el.dataset.k);
  if (el.id === 'volume') {
    player.setVolume(Number(el.value) / 100);
    if (!player.volume) lastHeard = '';
    else if (ready && player.current) lastHeard = stimulus();
    state();
  }
  if (el.id === 'seek' && ready) {
    const playing = !!player.current;
    player.stop();
    player.offset = ((Number(el.value) / 1000) * results[p.active].input.length) / fs;
    if (playing) listen();
    updateTime();
  }
});
document.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === 'mode') {
    mode = Number(el.value);
    tab = mode === 2 ? 'science' : 'model';
    show(false);
  }
  if (el.id === 'file' && el.files?.[0]) {
    cancelMic();
    void importClip(el.files[0], token);
  }
  if (el.dataset.slot) {
    activate(p, Number(el.dataset.slot));
    p.slots[p.active] = el.value;
    tab = 'model';
    show();
  }
  if (el.dataset.k && ['age', 'channels'].includes(el.dataset.k)) {
    const key = el.dataset.k;
    tabs();
    $('[data-k="' + key + '"]')?.focus({ preventScroll: true });
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    emergency();
    return;
  }
  if (
    !started ||
    dialog.open ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    (e.target as HTMLElement).closest('input,select,textarea,button,a,summary')
  )
    return;
  if (e.code === 'Space') {
    e.preventDefault();
    void play();
  }
  if (+e.key >= 1 && +e.key <= p.slots.length) switchLane(+e.key - 1);
});
dialog.onclose = () => {
  cancelMic();
  player.test?.stop();
  $('#modal').replaceChildren();
  state();
};
window.addEventListener('pagehide', emergency);
window.addEventListener('popstate', () => location.reload());
document.addEventListener('fullscreenchange', state);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) emergency();
});
for (const event of ['pointerdown', 'keydown', 'input', 'wheel'])
  window.addEventListener(event, idle, { passive: true });
idle();
show();
