import {
  protocols,
  adaptive,
  phases,
  sets,
  csv,
  nextTrial,
  respond,
  simulate,
  limit,
  type Mode,
  type Config,
  type Run,
} from '../lib/speech-in-noise';
import {
  checkBank,
  bankLength,
  render,
  earCheck,
  stereo,
  length,
  type Stimulus,
  type Layer,
} from '../lib/speech-in-noise-audio';
import { fs } from '../lib/studio/core';
import { player, decodeClip } from './studio-audio';
import { settings, wave, report } from './speech-in-noise-plots';

type Source = Run['source'];
type Pane = 'listen' | 'real' | 'demo' | 'trial' | 'report' | 'method';
const $ = (name: string) => document.getElementById(name)!;
const el = (name: string) => $('sn-' + name);
const btn = (name: string) => el(name) as HTMLButtonElement;
const field = (name: string) => el(name) as HTMLInputElement | HTMLSelectElement;
const list = (key: string) => document.querySelectorAll<HTMLButtonElement>('#sin [data-' + key + ']');
const text = (name: string, value: string) => (el(name).textContent = value);
const press = (b: HTMLElement, on: boolean) => b.setAttribute('aria-pressed', String(on));
const seed = el('seed') as HTMLInputElement,
  confirmEars = el('confirm') as HTMLInputElement;
const playButton = $('as-play') as HTMLButtonElement,
  canvas = el('wave') as HTMLCanvasElement;
const audio = player();
const runs = new Map<Mode, Partial<Record<Source, Run>>>();
const records = () => runs.get(mode)!;
const ears = new Set<number>();
let mode: Mode = 'fixed',
  pane: Pane = 'listen',
  source: Source = 'real';
let layer: Layer = 'mix',
  bank: Float32Array | undefined,
  stimulus: Stimulus | undefined;
let previewIndex = 0,
  previewWords = '',
  frame = 0,
  revision = 0;
let playing = false,
  answer = '',
  ready = false;
const duration = length / fs;

function config(): Config {
  return {
    mode,
    set: field('set').value as Config['set'],
    noise: field('noise').value as Config['noise'],
    phase: field('phase').value as Config['phase'],
    snr: +field('snr').value,
    repeats: +field('repeats').value,
    seed: +seed.value,
  };
}
function warn(message = '') {
  $('as-status').hidden = !message;
  $('as-status').textContent = message;
}
function stop() {
  revision++;
  audio.stop();
  cancelAnimationFrame(frame);
  playing = false;
  $('as-cursor').hidden = true;
  $('as-elapsed').style.width = '0';
  $('as-time').textContent = '0.00 / ' + duration.toFixed(2) + ' s';
  press(playButton, false);
  if (bank) playButton.textContent = '播放声音';
}
async function play(channels: Float32Array[], done: (ok: boolean) => void) {
  stop();
  warn();
  const id = revision;
  playing = true;
  function finish(ok: boolean) {
    if (id !== revision) return;
    stop();
    done(ok);
  }
  try {
    if (!(await audio.play(channels, 1, finish))) finish(false);
  } catch {
    finish(false);
    warn('无法播放。请确认浏览器允许本站播放声音，再试一次。');
  }
}

function redraw() {
  if (stimulus && pane === 'listen') wave(canvas, stimulus, previewWords);
}
function preview() {
  stop();
  const c = config();
  text('db', c.snr + ' dB');
  text('level', '信噪比 ' + c.snr + ' dB');
  text('phase-label', phases[c.phase]);
  text('level-title', adaptive(mode) ? '试听与起始信噪比' : mode === 'curve' ? '试听与中心信噪比' : '信噪比');
  text(
    'extra',
    (mode === 'bild'
      ? '双耳条件只影响试听，实验中自动交错。'
      : mode === 'maskers'
        ? '背景声选项只影响试听，实验中自动切换。'
        : '') +
      (c.set === 'zodiac'
        ? '生肖教学练习使用独立录音和规则，不提供标准 ZIN 分数。'
        : '试听会显示答案，正式实验中只播放声音。'),
  );
  list('layer').forEach((b) => press(b, b.dataset.layer === layer));
  list('read').forEach(
    (b) =>
      (b.hidden = !(
        b.dataset.read === mode ||
        b.dataset.read === 'fixed' ||
        (b.dataset.read === 'zodiac' && c.set === 'zodiac')
      )),
  );
  if (!bank) return;
  const sample = nextTrial({
    config: { ...c, mode: 'fixed', seed: 18191 + previewIndex * 11939 },
    source: 'real',
    rows: [],
  })!;
  previewWords = sample.target;
  stimulus = render(bank, sample);
  redraw();
}
async function loadBank() {
  playButton.disabled = true;
  playButton.textContent = '载入录音';
  warn();
  try {
    const response = await fetch($('sin').dataset.audio!);
    if (!response.ok) throw Error();
    bank = checkBank(await decodeClip(await response.arrayBuffer(), bankLength / fs));
    playButton.textContent = '播放声音';
    if (pane === 'listen') preview();
    if (pane === 'real') design();
  } catch {
    playButton.textContent = '重新载入';
    warn('录音载入失败。请在试听设置中重新载入，或先用模拟被试查看结果。');
  } finally {
    playButton.disabled = false;
  }
}
playButton.onclick = () => {
  if (!bank) return void loadBank();
  if (playing) return stop();
  if (!stimulus) return;
  void play(stereo(stimulus, layer), () => {});
  playButton.textContent = '停止';
  press(playButton, true);
  function tick() {
    if (!playing) return;
    const time = Math.min(duration, audio.elapsed());
    $('as-cursor').hidden = false;
    $('as-cursor').style.left = $('as-elapsed').style.width = (time / duration) * 100 + '%';
    $('as-time').textContent = time.toFixed(2) + ' / ' + duration.toFixed(2) + ' s';
    frame = requestAnimationFrame(tick);
  }
  tick();
};
new ResizeObserver(redraw).observe(canvas);
list('layer').forEach(
  (b) =>
    (b.onclick = () => {
      layer = b.dataset.layer as Layer;
      preview();
    }),
);
btn('shuffle').onclick = () => {
  previewIndex++;
  preview();
};
for (const name of ['phase', 'set', 'snr', 'noise']) field(name).oninput = preview;
btn('reset').onclick = () => {
  for (const [name, value] of Object.entries({ set: 'digits', noise: 'steady', phase: 'same', snr: '-6' }))
    field(name).value = value;
  layer = 'mix';
  previewIndex = 0;
  preview();
};

function show(next: Pane) {
  stop();
  warn();
  pane = next;
  const view = pane === 'real' || pane === 'demo' ? 'design' : pane;
  for (const name of ['listen', 'design', 'trial', 'report', 'method']) el(name).hidden = name !== view;
  list('pane').forEach((b) => press(b, b.dataset.pane === (pane === 'trial' ? 'real' : pane)));
  if (pane === 'listen') preview();
  if (pane === 'real' || pane === 'demo') design();
  if (pane === 'report') analysis();
  if (pane === 'trial') setupTrial();
  const tabs = document.querySelector<HTMLElement>('#sin .as-modes')!;
  if (tabs.getBoundingClientRect().top < 70) tabs.scrollIntoView({ block: 'start', behavior: 'instant' });
}
function choose() {
  const hash = location.hash.slice(1);
  mode = Object.hasOwn(protocols, hash) ? (hash as Mode) : 'fixed';
  if (hash === 'zodiac') field('set').value = 'zodiac';
  if (!runs.has(mode)) runs.set(mode, {});
  list('task').forEach((a) => {
    if (a.dataset.task === mode) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  $('as-index').textContent = '0' + (Object.keys(protocols).indexOf(mode) + 1);
  text('question', protocols[mode][1]);
  text('guide', protocols[mode][2]);
  source = records().real?.rows.length ? 'real' : records().demo ? 'demo' : 'real';
  layer = 'mix';
  show('listen');
}
window.addEventListener('hashchange', choose);
list('task').forEach(
  (a) =>
    (a.onclick = () => {
      if (a.dataset.task === mode) show('listen');
    }),
);
list('pane').forEach((b) => (b.onclick = () => show(b.dataset.pane as Pane)));
list('go').forEach((b) => (b.onclick = () => show(b.dataset.go as Pane)));

const binaural = (c: Config) => c.mode === 'bild' || c.phase === 'inverted';
const checked = () => ears.size === 2 && confirmEars.checked;
function design() {
  const c = config(),
    self = pane === 'real';
  const old = records()[self ? 'real' : 'demo'];
  const unfinished = !!(self && old && nextTrial(old));
  text('plan-title', protocols[mode][0] + (self ? ' · 本人作答' : ' · 模拟被试'));
  text('plan', protocols[mode][2]);
  text('setup', settings(c));
  el('repeats-label').hidden = adaptive(mode);
  text('count', (adaptive(mode) ? '最多 ' : '共 ') + limit(c) + ' 组');
  text(
    'rule',
    !self
      ? '按教学概率模型生成作答，不播放录音。参数假设见实验方法。'
      : adaptive(mode)
        ? '每条阶梯达到六次转折或完成 24 组即停止。未满六次转折不报告阈值。'
        : '每组一次，先听再选。完整作答后可查看逐词得分与混淆矩阵。',
  );
  el('check').hidden = !self;
  const required = binaural(c) || !!(unfinished && binaural(old!.config));
  el('confirm-label').hidden = !required;
  confirmEars.disabled = ears.size !== 2;
  text('ears', ears.size === 2 ? '左右试听已完成' : required ? '请依次试听左右声道' : '可先检查耳机左右声道');
  el('existing').hidden = !old;
  if (old)
    text(
      'existing',
      '上轮已答 ' +
        old.rows.length +
        ' 组，' +
        settings(old.config) +
        '。开启新一轮会替换这份记录，可先到数据分析导出。',
    );
  btn('resume').hidden = !unfinished;
  btn('resume').disabled = !bank || !!(old && binaural(old.config) && !checked());
  btn('start').disabled = self && (!bank || (binaural(c) && !checked()));
  text('start', self ? (!bank ? '等待录音载入' : old ? '重新开始' : '开始实验') : '生成模拟数据');
}
field('repeats').onchange = design;
confirmEars.onchange = design;
btn('random').onclick = () => (seed.value = String(1 + Math.floor(Math.random() * 999999)));
list('ear').forEach(
  (b) =>
    (b.onclick = () => {
      const side = Number(b.dataset.ear);
      text('ears', side ? '正在播放右耳' : '正在播放左耳');
      void play(earCheck(side), (ok) => {
        if (ok) {
          ears.add(side);
          b.textContent = side ? '右耳 ✓' : '左耳 ✓';
        }
        design();
      });
    }),
);
btn('start').onclick = () => {
  if (!seed.reportValidity()) return;
  const c = config();
  if (pane === 'demo') {
    source = 'demo';
    records().demo = simulate(c);
    show('report');
  } else if (bank && (!binaural(c) || checked())) {
    source = 'real';
    records().real = { config: c, rows: [], source };
    show('trial');
    playTrial();
  }
};
btn('resume').onclick = () => {
  source = 'real';
  show('trial');
};
btn('end').onclick = () => {
  source = 'real';
  show('report');
};

function picks() {
  const slots = el('picks');
  slots.replaceChildren();
  for (let i = 0; i < 3; i++) {
    const span = document.createElement('span');
    span.textContent = answer[i] ?? '·';
    slots.append(span);
  }
  el('pad')
    .querySelectorAll('button')
    .forEach((b) => (b.disabled = !ready || answer.length === 3));
  btn('undo').disabled = !ready || !answer;
  field('rating').disabled = !ready;
  btn('submit').disabled = !ready || answer.length !== 3;
  if (ready) text('prompt', answer.length === 3 ? '核对顺序后提交' : '请依次选出听到的三个词');
}
function select(v: string) {
  if (ready && answer.length < 3) {
    answer += v;
    picks();
  }
}
function setupTrial() {
  const run = records().real!;
  ready = false;
  answer = '';
  field('rating').value = '';
  const pad = el('pad');
  pad.className = run.config.set;
  pad.replaceChildren();
  for (const v of sets[run.config.set]) {
    const button = document.createElement('button');
    button.textContent = v;
    button.onclick = () => select(v);
    pad.append(button);
  }
  const max = limit(run.config),
    n = run.rows.length;
  text('progress', '第 ' + (n + 1) + ' 组 / ' + (adaptive(mode) ? '最多 ' : '') + max + ' 组');
  const bar = el('bar') as HTMLProgressElement;
  bar.max = max;
  bar.value = n;
  text('prompt', '准备好后播放本组');
  btn('next').disabled = false;
  text('next', '播放本组');
  picks();
}
function playTrial() {
  const trial = nextTrial(records().real!);
  if (!bank || !trial || ready) return;
  if (playing) {
    stop();
    text('prompt', '播放已中断，请重新播放本组');
    text('next', '重新播放');
    return;
  }
  text('prompt', '请听三个词…');
  text('next', '停止');
  void play(stereo(render(bank, trial)), (ok) => {
    ready = ok;
    btn('next').disabled = ok;
    text('next', ok ? '已播放' : '重新播放');
    if (!ok) text('prompt', '播放已中断，请重新播放本组');
    picks();
  });
}
btn('next').onclick = playTrial;
btn('undo').onclick = () => {
  answer = answer.slice(0, -1);
  picks();
};
btn('submit').onclick = () => {
  if (!ready || answer.length !== 3) return;
  const run = records().real!,
    rating = field('rating').value;
  respond(run, answer, rating === '' ? null : +rating);
  if (nextTrial(run)) {
    setupTrial();
    btn('next').focus();
  } else show('report');
};
window.addEventListener('keydown', (e) => {
  if (pane !== 'trial' || !ready || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target === field('rating'))
    return;
  if (e.key === 'Backspace') {
    e.preventDefault();
    btn('undo').click();
  }
  if (records().real?.config.set === 'digits' && /^[0-9]$/.test(e.key)) select(e.key);
});

function analysis() {
  list('source').forEach((b) => press(b, b.dataset.source === source));
  const run = records()[source];
  el('summary').replaceChildren();
  btn('export').hidden = !run?.rows.length;
  if (!run?.rows.length) text('summary', source === 'real' ? '还没有本人的作答记录。' : '还没有模拟记录。');
  else report(el('summary'), run);
  text('again', source === 'demo' ? '模拟一轮' : run && nextTrial(run) ? '继续实验' : '进入本人实验');
}
list('source').forEach(
  (b) =>
    (b.onclick = () => {
      source = b.dataset.source as Source;
      analysis();
    }),
);
btn('again').onclick = () => show(source);
btn('export').onclick = () => {
  const run = records()[source]!;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF', csv(run)], { type: 'text/csv;charset=utf-8' }));
  a.download = 'mandarin-' + mode + '-' + source + '-' + run.config.seed + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
choose();
void loadBank();
