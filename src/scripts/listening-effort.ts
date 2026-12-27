import {
  conditions,
  createRun,
  csv,
  lessons,
  preview,
  simulate,
  type Condition,
  type Lesson,
  type Plan,
  type Run,
  type Task,
} from '../lib/listening-effort';
import { pupilCsv } from '../lib/effort-pupil';
import { noises, type Masker } from '../lib/speech-in-noise';
import { bankLength, checkBank, render, stereo, length, type Stimulus } from '../lib/speech-in-noise-audio';
import { fs } from '../lib/studio/core';
import { player, decodeClip } from './studio-audio';
import { btn, buttons, el, text, press, trials } from './effort-trials';
import { plotPupil, report, waveforms } from './effort-plots';

const input = (id: string) => el(id) as HTMLInputElement;
const val = (id: string) => Number(input(id).value);
const select = (id: string) => el(id) as HTMLSelectElement;
const canvas = (id: string) => el(id) as HTMLCanvasElement;
const audio = player();
const records: Record<Task, Partial<Record<Run['source'], Run>>> = { rating: {}, dual: {}, recall: {} };
const notices = document.getElementById('as-status')!;
const tabs = document.querySelectorAll<HTMLAnchorElement>('#effort [data-tab]');
const guides = {
  listen: '先听 A 和 B，再显示数字核对。把 B 调到和 A 一样的信噪比，比较两次听感。两条波形使用相同的纵轴比例。',
  rating: '先选你听到的数字，再给费力感打分。即使没听清，也请按真实感受评分。',
  dual: '先练习一次，在播放中按方向键。正式实验每轮五组，混合呈现三种任务。每组开始前先看提示。',
  recall: '听完每组后默记末位数字。三组一串，中途暂停会从这串的开头重做。',
};
let mode: Lesson = 'listen',
  pane: 'setup' | 'trial' | 'records' | 'method' = 'setup';
let source: Run['source'] = 'real';
let bank: Float32Array | undefined,
  loading = false,
  stimuli: Stimulus[] = [];
let index = 0,
  shown = false,
  playing: Condition | null = null,
  frame = 0,
  version = 0;
const current = () => records[mode as Task];
const taskMode = () => mode !== 'listen' && mode !== 'pupil';
function note(message = '') {
  notices.hidden = !message;
  notices.textContent = message;
}
function download(name: string, data: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff', data], { type: 'text/csv;charset=utf-8' }));
  a.download = name + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function config(): Plan {
  return {
    task: mode as Task,
    A: val('A'),
    B: val('B'),
    seed: val('seed'),
    noise: select('noise').value as Masker,
    repeats: val('repeats'),
  };
}
const trialsUI = trials(audio, (practice, message) => {
  source = 'real';
  show(practice || message ? 'setup' : 'records');
  note(message);
  if (message) notices.scrollIntoView({ block: 'nearest' });
});
function stop() {
  version++;
  cancelAnimationFrame(frame);
  playing = null;
  audio.stop();
  buttons('play').forEach((b) => {
    press(b, false);
    b.querySelector('.le-icon')!.textContent = loading ? '载入中' : bank ? '▶ 试听' : '重新载入';
    b.nextElementSibling!.querySelector('i')!.hidden = true;
  });
}
function updateBank() {
  buttons('play').forEach((b) => (b.disabled = loading));
  for (const id of ['practice', 'start', 'resume']) btn(id).disabled = loading || !bank;
}
async function load() {
  if (loading) return;
  loading = true;
  updateBank();
  stop();
  note();
  try {
    const response = await fetch(document.getElementById('effort')!.dataset.bank!);
    if (!response.ok) throw Error();
    bank = checkBank(await decodeClip(await response.arrayBuffer(), bankLength / fs));
  } catch {
    note('录音载入失败。可在对比试听中重新载入，或先使用模拟数据。');
  } finally {
    loading = false;
    updateBank();
    stop();
    if (mode === 'listen' && pane === 'setup') refresh();
  }
}
function redraw() {
  if (pane !== 'setup') return;
  if (mode === 'listen' && stimuli.length)
    waveforms(
      conditions.map((c) => canvas('wave' + c)),
      stimuli,
    );
  if (mode === 'pupil') plotPupil(canvas('plot'), el('pupil-output'), pupilPlan());
}
function reveal() {
  text('words', shown ? [...preview(config().noise, index).target].join(' ') : '• • •');
  text('reveal', shown ? '隐藏数字' : '显示数字');
}
async function listen(b: HTMLButtonElement) {
  if (!bank) return void load();
  const code = b.dataset.play as Condition;
  if (playing === code) return stop();
  stop();
  note();
  const id = version;
  playing = code;
  press(b, true);
  b.querySelector('.le-icon')!.textContent = '■ 停止';
  const cursor = b.nextElementSibling!.querySelector('i')!;
  cursor.hidden = false;
  cursor.style.left = '0';
  function tick() {
    if (id !== version) return;
    cursor.style.left = Math.min(100, ((audio.elapsed() * fs) / length) * 100) + '%';
    frame = requestAnimationFrame(tick);
  }
  try {
    const ok = await audio.play(stereo(stimuli[conditions.indexOf(code)]), 1, () => {
      if (id === version) stop();
    });
    if (id === version) {
      if (ok) tick();
      else stop();
    }
  } catch {
    if (id === version) {
      stop();
      note('无法播放声音，请确认浏览器允许本站播放音频。');
    }
  }
}
buttons('play').forEach((b) => (b.onclick = () => void listen(b)));
btn('reveal').onclick = () => {
  shown = !shown;
  reveal();
};
btn('next').onclick = () => {
  index++;
  shown = false;
  refresh();
};
btn('go').onclick = () => (location.hash = 'rating');
function refresh() {
  stop();
  const p = config();
  conditions.forEach((c) => {
    text('label' + c, p[c] + ' dB');
    text('db' + c, p[c] + ' dB');
  });
  if (mode === 'listen') {
    reveal();
    if (bank) {
      const sample = preview(p.noise, index);
      stimuli = conditions.map((c) => render(bank!, { ...sample, snr: p[c] }));
      redraw();
    }
  } else if (taskMode()) {
    const r = current().real;
    const count = p.repeats * { rating: 2, recall: 6, dual: 5 }[p.task];
    text(
      'count',
      '共 ' +
        count +
        ' 组' +
        (p.task === 'recall' ? ' · ' + count / 3 + ' 串' : '') +
        (p.A === p.B ? ' · 两个条件的信噪比相同' : ''),
    );
    btn('resume').hidden = !r || r.steps.length === r.rows.length;
    el('existing').hidden = !r;
    if (r)
      text(
        'existing',
        '本人上轮已答 ' +
          r.rows.length +
          ' / ' +
          r.steps.length +
          ' 组（A ' +
          r.plan.A +
          '、B ' +
          r.plan.B +
          ' dB）。重新开始会覆盖上轮。',
      );
    text('start', r ? '重新开始' : '开始本人实验');
  }
}
['A', 'B', 'seed', 'noise', 'repeats'].forEach((id) => (el(id).oninput = refresh));
btn('reset').onclick = () => {
  for (const key of ['A', 'B', 'seed']) input(key).value = input(key).defaultValue;
  select('noise').selectedIndex = 0;
  select('repeats').value = '2';
  shown = false;
  index = 0;
  refresh();
};

function results() {
  const record = current();
  const r = record[source];
  buttons('source').forEach((b) => press(b, b.dataset.source === source));
  text('source', lessons[mode][0] + ' · ' + (source === 'real' ? '本人作答' : '模拟数据'));
  btn('export').hidden = !r?.rows.length;
  el('output').replaceChildren();
  text('back', source === 'real' && r && r.rows.length < r.steps.length ? '继续上轮' : '回到设置');
  if (!r?.rows.length) {
    text('summary', source === 'real' ? '还没有提交完整记录。' : '请回到设置，生成一轮模拟数据。');
    return;
  }
  const p = r.plan;
  text(
    'summary',
    'A ' +
      p.A +
      ' dB · B ' +
      p.B +
      ' dB · ' +
      noises[p.noise] +
      ' · 种子 ' +
      p.seed +
      ' · 已答 ' +
      r.rows.length +
      ' / ' +
      r.steps.length +
      ' 组' +
      (source === 'demo' ? '。数据由教学模型生成，未使用本人作答。' : ''),
  );
  report(el('output'), r);
}
function show(next: typeof pane) {
  trialsUI.stop();
  stop();
  note();
  pane = next;
  const setup = next === 'setup';
  el('lab').hidden = !setup || mode === 'pupil';
  el('pupil').hidden = !setup || mode !== 'pupil';
  el('trial').hidden = next !== 'trial';
  el('report').hidden = next !== 'records';
  el('methods').hidden = next !== 'method';
  btn('records').hidden = !taskMode();
  for (const id of ['setup', 'records', 'method']) press(btn(id), next === id);
  text('setup', mode === 'listen' ? '对比试听' : mode === 'pupil' ? '模拟参数' : '实验设置');
  if (next === 'records') results();
  if (next !== 'trial') {
    const section = el(
      next === 'records' ? 'report' : next === 'method' ? 'methods' : mode === 'pupil' ? 'pupil' : 'lab',
    );
    if (section.getBoundingClientRect().top < 70) section.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  if (next === 'method') {
    const idx = { listen: 0, rating: 0, dual: 1, recall: 2, pupil: 3 }[mode];
    el('methods')
      .querySelectorAll('details')
      .forEach((d, i) => (d.open = i === idx));
  }
  if (!setup) return;
  if (mode === 'pupil') {
    redraw();
    return;
  }
  const listen = mode === 'listen';
  text('guide', guides[mode]);
  el('listen').hidden = !listen;
  el('instructions').hidden = listen;
  el('design').hidden = listen;
  el('start-listen').hidden = !listen;
  text('intro', lessons[mode][0]);
  document.querySelectorAll<HTMLElement>('[data-how]').forEach((x) => (x.hidden = x.dataset.how !== mode));
  refresh();
  if (!bank && !loading) note('可在对比试听中载入录音，或先用模拟数据查看结果。');
}
function choose() {
  const hash = location.hash.slice(1);
  mode = Object.hasOwn(lessons, hash) ? (hash as Lesson) : 'listen';
  source = taskMode() && !current().real && current().demo ? 'demo' : 'real';
  tabs.forEach((t) =>
    t.dataset.tab === mode ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'),
  );
  text('question', lessons[mode][1]);
  show('setup');
}
function start(practice = false, resume = false) {
  if (!bank || (!resume && !input('seed').reportValidity())) return;
  const p = config(),
    record = current();
  const r = resume ? record.real! : createRun(practice ? { ...p, seed: p.seed + 1000003, repeats: 1 } : p);
  if (practice) r.steps = r.steps.filter((s) => s.condition === 'A' && (p.task !== 'dual' || s.cue));
  else record.real = r;
  show('trial');
  trialsUI.start(r, bank, practice);
}
btn('start').onclick = () => start();
btn('resume').onclick = () => start(false, true);
btn('practice').onclick = () => start(true);
btn('demo').onclick = () => {
  if (!input('seed').reportValidity()) return;
  current().demo = simulate(config());
  source = 'demo';
  show('records');
};
btn('export').onclick = () => {
  const r = current()[source]!;
  download('effort-' + mode + '-' + source + '-' + r.plan.seed, csv(r));
};
buttons('source').forEach(
  (b) =>
    (b.onclick = () => {
      source = b.dataset.source as Run['source'];
      results();
    }),
);
btn('back').onclick = () => {
  const r = current().real;
  if (source === 'real' && r && r.rows.length < r.steps.length) start(false, true);
  else show('setup');
};
btn('setup').onclick = btn('close').onclick = () => show('setup');
btn('records').onclick = () => show('records');
btn('method').onclick = () => show('method');
tabs.forEach(
  (t) =>
    (t.onclick = () => {
      if (t.hash === location.hash) choose();
    }),
);
window.addEventListener('hashchange', choose);
function pupilPlan() {
  for (const id of ['offset', 'amplitude', 'peak']) {
    const out = el('out-' + id);
    out.textContent = val(id).toFixed(id === 'peak' ? 1 : 2) + ' ' + out.dataset.unit;
  }
  return {
    offset: val('offset'),
    amplitude: val('amplitude'),
    peak: val('peak'),
    late: select('window').value === 'late',
    blink: input('blink').checked,
  };
}
for (const id of ['offset', 'amplitude', 'peak', 'window', 'blink']) el(id).oninput = redraw;
btn('defaults').onclick = () => {
  for (const key of ['offset', 'amplitude', 'peak']) input(key).value = input(key).defaultValue;
  input('blink').checked = false;
  select('window').selectedIndex = 0;
  redraw();
};
btn('save-pupil').onclick = () => download('effort-pupil-synthetic', pupilCsv(pupilPlan()));
window.addEventListener('resize', redraw);
void load();
choose();
