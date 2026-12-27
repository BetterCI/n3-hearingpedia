import {
  lessons,
  defaults,
  paths,
  signed,
  earSnrs,
  preview,
  choices,
  simulate,
  createRun,
  submit,
  csv,
  type Lesson,
  type Path,
  type Settings,
  type Plan,
  type Run,
} from '../lib/bimodal-ci';
import { stereo, type Scene } from '../lib/bimodal-audio';
import { earCheck } from '../lib/speech-in-noise-audio';
import { noises } from '../lib/speech-in-noise';
import { fs } from '../lib/studio/core';
import { player } from './studio-audio';
import { monitor } from './bimodal-player';
import { processor } from './bimodal-render';
import { draw, angleAt, bandAt, report, pad } from './bimodal-plots';

const el = (name: string) => document.getElementById('bc-' + name)!;
const btn = (name: string) => el(name) as HTMLButtonElement;
const field = (name: string) => el(name) as HTMLInputElement;
const text = (name: string, s: string) => (el(name).textContent = s);
const buttons = (attr: string) => document.querySelectorAll<HTMLButtonElement>('#bici [data-' + attr + ']');
const press = (b: HTMLElement, on: boolean) => b.setAttribute('aria-pressed', String(on));
const tabs = document.querySelectorAll<HTMLAnchorElement>('#bici [data-lesson]');
const canvas = el('graph') as HTMLCanvasElement;
const status = document.getElementById('as-status')!;
const dsp = processor(document.getElementById('bici')!.dataset.bank!);
const audio = player();
const heard = new Set<number>();
const records: Partial<Record<Run['source'], Run>> = {};
const saved = new Map<Lesson, Settings>();
const units = { cutoff: ' Hz', shift: ' 半音', delay: ' ms', balance: ' dB', snr: ' dB', angle: '°' };
const knobs = Object.keys(units) as (keyof typeof units)[];
const titles = {
  compare: '双耳输出频谱',
  acoustic: '双耳输出频谱',
  mapping: '合成频带对应',
  timing: '附加延迟与电平',
  shadow: '两耳输入信噪比',
  test: '',
};
const hints = {
  compare: '频率 / Hz · 时间 / s',
  acoustic: '频率 / Hz · 时间 / s',
  mapping: '点选上方频带 · 中心频率 / Hz',
  timing: '方块表示附加时间与幅度，未绘制实际波形',
  shadow: '拖动噪声源 · 正前方为 0°',
  test: '',
};
const suggestions: Record<Lesson, [string, Partial<Settings>][]> = {
  compare: [
    ['安静', { noise: 'quiet' }],
    ['加噪声', { noise: 'steady', snr: -4 }],
  ],
  acoustic: [
    ['300 Hz', { cutoff: 300 }],
    ['700 Hz', { cutoff: 700 }],
    ['1,500 Hz', { cutoff: 1500 }],
  ],
  mapping: [
    ['下移 4 半音', { shift: -4 }],
    ['恢复对齐', { shift: 0 }],
    ['上移 4 半音', { shift: 4 }],
  ],
  timing: [
    ['左晚 6 ms', { delay: -6, balance: 0 }],
    ['同步等电平', { delay: 0, balance: 0 }],
    ['右晚 6 ms', { delay: 6, balance: 0 }],
  ],
  shadow: [
    ['左侧', { angle: -90 }],
    ['同向', { angle: 0 }],
    ['右侧', { angle: 90 }],
  ],
  test: [],
};
type Pane = 'setup' | 'trial' | 'records' | 'method';
let mode: Lesson = 'compare',
  pane: Pane = 'setup',
  origin: Lesson = 'compare',
  path: Path = 'bimodal';
let p = defaults(mode),
  exam = defaults('test'),
  scene: Scene | undefined;
let focus = 3,
  index = 0,
  reveal = false,
  showPlot = false,
  playing = false,
  failed = false,
  source: Run['source'] = 'real';
let answer = '',
  ready = false,
  epoch = 0,
  zoom = false;
const special = () => ['mapping', 'timing', 'shadow'].includes(mode);
const view = () => (!showPlot && special() ? mode : 'compare');
const previewing = () => pane === 'setup' && mode !== 'test';
const transport = monitor((fraction, on) => {
  playing = on;
  if (scene && !failed) text('play', on ? '■ 停止' : '▶ 播放声音');
  const cursor = el('cursor');
  cursor.hidden = !on || view() !== 'compare';
  cursor.style.left = pad + (canvas.clientWidth - pad - 3) * fraction + 'px';
  text('time', ((fraction * (scene?.tracks.ciL.length ?? 0)) / fs).toFixed(2) + ' s');
});
function warn(message = '') {
  status.hidden = !message;
  status.textContent = message;
}
function stop() {
  epoch++;
  transport.stop();
  audio.stop();
  buttons('ear').forEach((b) => press(b, false));
}
function settings(s: Settings) {
  const background =
    s.noise === 'quiet' ? '安静' : noises[s.noise] + ' ' + signed(s.angle) + '° · 基准 ' + s.snr + ' dB';
  return [
    s.bands + ' 通道',
    s.cutoff + ' Hz 低通',
    '右 CI ' + signed(s.shift) + ' 半音',
    '右减左 ' + signed(s.delay) + ' ms / ' + signed(s.balance) + ' dB',
    background,
  ].join(' · ');
}
function paint() {
  if (!previewing()) return;
  const graph = view();
  text('chart-name', titles[graph]);
  text(
    'caption',
    zoom && (path === 'bimodal' || path === 'ha') ? '频率 / Hz · 时间 / s · 虚线为低通上限' : hints[graph],
  );
  el('zoom').hidden = special();
  press(btn('wide'), !zoom);
  press(btn('low'), zoom);
  el('views').hidden = !special();
  text('special', mode === 'shadow' ? '声场图' : mode === 'timing' ? '时序图' : '频带图');
  press(btn('special'), !showPlot);
  press(btn('spectrum'), showPlot);
  el('cursor').hidden = !playing || graph !== 'compare';
  canvas.dataset.view = graph;
  canvas.setAttribute('aria-label', titles[graph] + '，' + paths[path][0] + '，' + settings(p));
  draw(canvas, graph, p, path, scene, focus, zoom);
}
function choosePath(next: Path) {
  path = next;
  transport.choose(next);
  buttons('path').forEach((b) => press(b, b.dataset.path === path));
  const info = {
    ci: '左耳听 CI 声码器，右耳静音。',
    ciRight: '右耳听偏移后的 CI 合成信号，左耳静音。',
    ha: '左耳静音，右耳只保留低频声学输入。',
    bimodal: '左耳听 CI 声码器，右耳听低频声学输入。',
    bilateral: '两耳分别听独立噪声载波合成的 CI 信号。',
    original: '两耳听处理前的输入，仅作电平匹配和峰值保护。',
  };
  const [l, r] = earSnrs(p);
  text(
    'route-info',
    info[path] +
      (l !== null && r !== null ? ' 输入信噪比为左 ' + l.toFixed(1) + '、右 ' + r.toFixed(1) + ' dB。' : ''),
  );
  paint();
}
function digits() {
  text('digits', reveal ? [...preview(index).target].join(' ') : '• • •');
  text('reveal', reveal ? '隐藏数字' : '显示数字');
}
function update() {
  stop();
  warn();
  scene = undefined;
  failed = false;
  if (mode === 'shadow' && p.noise === 'quiet') p.noise = 'steady';
  const fields: Record<keyof typeof units, boolean> = {
    cutoff: mode === 'acoustic' || mode === 'compare' || mode === 'shadow',
    shift: mode === 'mapping',
    delay: mode === 'timing',
    balance: mode === 'timing',
    snr: p.noise !== 'quiet',
    angle: mode === 'shadow',
  };
  for (const k of knobs) {
    el(k + '-box').hidden = !fields[k];
    field(k).value = String(p[k]);
    text('out-' + k, (k === 'cutoff' ? String(p[k]) : signed(p[k])) + units[k]);
  }
  field('bands').value = String(p.bands);
  field('noise').value = p.noise;
  (el('noise') as HTMLSelectElement).options[0].disabled = mode === 'shadow';
  focus = Math.min(focus, p.bands - 1);
  digits();
  choosePath(path);
  btn('play').disabled = true;
  text('play', '准备中…');
  dsp.render(
    preview(index),
    p,
    true,
    (result) => {
      scene = result;
      paint();
      btn('play').disabled = false;
      text('play', '▶ 播放声音');
    },
    () => {
      failed = true;
      warn('声音准备失败，请重试。');
      text('play', '重新载入');
      btn('play').disabled = false;
    },
  );
}
function explore() {
  const bilateral = mode === 'mapping';
  zoom = mode === 'acoustic';
  path = bilateral ? 'bilateral' : 'bimodal';
  focus = Math.floor((p.bands - 1) / 2);
  showPlot = false;
  text('guide', lessons[mode][2]);
  text('control-name', mode === 'compare' ? '听音设置' : lessons[mode][0]);
  buttons('path').forEach((b) => {
    const name = b.dataset.path;
    b.hidden = bilateral
      ? !['ci', 'ciRight', 'bilateral'].includes(name!)
      : name === 'ciRight' ||
        (mode === 'timing'
          ? !['bilateral', 'bimodal'].includes(name!)
          : mode === 'acoustic' && name === 'bilateral');
    if (name === 'ci') b.querySelector('b')!.textContent = bilateral ? '左侧 CI' : '单侧 CI';
  });
  el('presets').replaceChildren();
  suggestions[mode].forEach(([title, patch]) => {
    const b = document.createElement('button');
    b.textContent = title;
    b.onclick = () => {
      Object.assign(p, patch);
      showPlot = false;
      update();
    };
    el('presets').append(b);
  });
  update();
}
buttons('path').forEach((b) => (b.onclick = () => choosePath(b.dataset.path as Path)));
for (const k of knobs)
  field(k).oninput = () => {
    p[k] = Number(field(k).value);
    update();
  };
field('bands').onchange = () => {
  p.bands = Number(field('bands').value);
  update();
};
field('noise').onchange = () => {
  p.noise = field('noise').value as Settings['noise'];
  update();
};
btn('reset').onclick = () => {
  Object.assign(p, defaults(mode));
  explore();
};
btn('change').onclick = () => {
  index++;
  reveal = false;
  update();
};
btn('reveal').onclick = () => {
  reveal = !reveal;
  digits();
};
btn('special').onclick = () => {
  showPlot = false;
  paint();
};
btn('spectrum').onclick = () => {
  showPlot = true;
  paint();
};
btn('wide').onclick = () => {
  zoom = false;
  paint();
};
btn('low').onclick = () => {
  zoom = true;
  paint();
};
btn('play').onclick = async () => {
  if (failed) return update();
  if (playing) return stop();
  if (!scene) return;
  stop();
  warn();
  try {
    await transport.play(scene, path);
  } catch {
    stop();
    warn('请允许浏览器播放声音后重试。');
  }
};
function move(e: PointerEvent) {
  const r = canvas.getBoundingClientRect(),
    x = e.clientX - r.left,
    y = e.clientY - r.top;
  if (view() === 'shadow') {
    const a = angleAt(x, y, r.width, r.height);
    if (p.angle !== a) {
      p.angle = a;
      update();
    }
  } else if (view() === 'mapping') {
    focus = bandAt(x, r.width, p.bands);
    paint();
  }
}
canvas.onpointerdown = (e) => {
  if (['shadow', 'mapping'].includes(view())) {
    canvas.setPointerCapture(e.pointerId);
    move(e);
  }
};
canvas.onpointermove = (e) => {
  if (canvas.hasPointerCapture(e.pointerId)) move(e);
};
window.addEventListener('resize', paint);

function plan(): Plan {
  return {
    settings: exam,
    set: field('set').value as Plan['set'],
    seed: Number(field('seed').value),
    rounds: Number(field('rounds').value),
  };
}
function design() {
  const r = records.real,
    c = plan();
  text('plan', settings(exam));
  text('count', '共 ' + choices(c.set).length * c.rounds + ' 组');
  const confirmed = heard.size === 2 && field('confirm').checked;
  text(
    'check',
    heard.size < 2 ? '请先完整播放上方左右耳试听。' : confirmed ? '已确认两侧声道。' : '请勾选上方确认框。',
  );
  btn('start').disabled = btn('resume').disabled = !confirmed;
  btn('resume').hidden = !r || r.answers.length === r.trials.length;
  el('existing').hidden = !r;
  if (r)
    text(
      'existing',
      '上轮已答 ' + r.answers.length + ' / ' + r.trials.length + ' 组。继续会沿用原设置，重做会覆盖上一轮。',
    );
  text('start', r ? '重新开始' : '开始本人实验');
}
buttons('ear').forEach(
  (b) =>
    (b.onclick = async () => {
      const ear = Number(b.dataset.ear);
      stop();
      warn();
      const id = epoch;
      press(b, true);
      const done = (ok: boolean) => {
        if (id !== epoch) return;
        press(b, false);
        if (ok) {
          heard.add(ear);
          b.textContent = (ear ? '右耳' : '左耳') + ' ✓';
          if (mode === 'test' && pane === 'setup') design();
        } else warn('试听未完成，请再试一次。');
      };
      try {
        if (!(await audio.play(earCheck(ear), 1, done))) done(false);
      } catch {
        done(false);
      }
    }),
);
for (const id of ['rounds', 'set', 'confirm']) field(id).onchange = design;
btn('random').onclick = () => (field('seed').value = String(1 + Math.floor(Math.random() * 999999)));
btn('take').onclick = () => {
  exam = { ...p };
  origin = mode;
  field('set').value = mode === 'mapping' ? 'bilateral' : mode === 'acoustic' ? 'bimodal' : 'all';
  location.hash = 'test';
};
btn('edit').onclick = () => {
  saved.set(origin, { ...exam });
  location.hash = origin;
};

function results() {
  const r = records[source];
  buttons('source').forEach((b) => press(b, b.dataset.source === source));
  text('report-name', source === 'demo' ? '等概率模拟数据' : '本人作答');
  el('output').replaceChildren();
  btn('export').hidden = !r?.answers.length;
  text('back', source === 'real' && r && r.answers.length < r.trials.length ? '继续上轮' : '回到设置');
  if (!r?.answers.length) {
    text('description', source === 'demo' ? '还没有模拟数据。' : '还没有本人作答。');
    return;
  }
  text(
    'description',
    settings(r.plan.settings) +
      ' · 种子 ' +
      r.plan.seed +
      ' · 已答 ' +
      r.answers.length +
      ' / ' +
      r.trials.length +
      ' 组',
  );
  report(el('output'), r);
}
function show(next: Pane) {
  stop();
  dsp.cancel();
  warn();
  pane = next;
  ready = false;
  scene = undefined;
  const designMode = mode === 'test';
  el('work').hidden = !previewing();
  el('design').hidden = !designMode || pane !== 'setup';
  el('trial').hidden = pane !== 'trial';
  el('report').hidden = pane !== 'records';
  el('methods').hidden = pane !== 'method';
  btn('records').hidden = !designMode;
  buttons('ear').forEach((b) => (b.disabled = pane === 'trial'));
  text('setup', designMode ? '实验设置' : '参数探索');
  for (const id of ['setup', 'method', 'records']) press(btn(id), pane === id);
  if (next === 'method')
    el('methods')
      .querySelectorAll('details')
      .forEach((d, i) => (d.open = Object.keys(lessons)[i] === mode));
  if (previewing()) explore();
  if (pane === 'setup' && designMode) design();
  if (next === 'records') results();
  if (next === 'trial') trial();
  const section = el(
    next === 'trial'
      ? 'trial'
      : next === 'records'
        ? 'report'
        : next === 'method'
          ? 'methods'
          : designMode
            ? 'design'
            : 'work',
  );
  const pos = section.getBoundingClientRect();
  if (pos.top < 70 || (next === 'trial' && pos.bottom > innerHeight))
    section.scrollIntoView({ block: 'start', behavior: 'instant' });
}
function choose() {
  const hash = location.hash.slice(1);
  mode = Object.hasOwn(lessons, hash) ? (hash as Lesson) : 'compare';
  document.getElementById('bici')!.dataset.mode = mode;
  p = saved.get(mode) ?? defaults(mode);
  saved.set(mode, p);
  tabs.forEach((t) =>
    t.dataset.lesson === mode ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'),
  );
  text('question', lessons[mode][1]);
  show('setup');
}
tabs.forEach(
  (t) =>
    (t.onclick = () => {
      if (location.hash === t.hash) choose();
    }),
);
window.addEventListener('hashchange', choose);
btn('setup').onclick = btn('close').onclick = () => show('setup');
btn('method').onclick = () => show('method');
btn('records').onclick = () => show('records');
btn('start').onclick = () => {
  if (!field('seed').reportValidity()) return;
  records.real = createRun(plan());
  source = 'real';
  show('trial');
};
btn('resume').onclick = () => {
  source = 'real';
  show('trial');
};
btn('demo').onclick = () => {
  if (!field('seed').reportValidity()) return;
  records.demo = simulate(plan());
  source = 'demo';
  show('records');
};
buttons('source').forEach(
  (b) =>
    (b.onclick = () => {
      source = b.dataset.source as Run['source'];
      results();
    }),
);
btn('back').onclick = () => {
  const r = records.real;
  if (source === 'real' && r && r.answers.length < r.trials.length) show('trial');
  else show('setup');
};
btn('export').onclick = () => {
  const r = records[source]!,
    a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff', csv(r)], { type: 'text/csv;charset=utf-8' }));
  a.download = 'bimodal-' + source + '-' + r.plan.seed + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

function trial() {
  stop();
  const r = records.real!,
    i = r.answers.length,
    t = r.trials[i];
  text('step', '第 ' + (i + 1) + ' / ' + r.trials.length + ' 组');
  const progress = el('progress') as HTMLProgressElement;
  progress.max = r.trials.length;
  progress.value = i;
  answer = '';
  ready = false;
  scene = undefined;
  el('entry').hidden = true;
  text('answer', '_ _ _');
  text('instruction', '听完之后，按顺序输入三个数字。');
  btn('listen').hidden = false;
  btn('listen').disabled = true;
  text('listen', '准备中…');
  dsp.render(
    t,
    r.plan.settings,
    false,
    (result) => {
      scene = result;
      text('listen', '▶ 播放本组');
      btn('listen').disabled = false;
      btn('listen').focus({ preventScroll: true });
    },
    () => {
      show('setup');
      warn('载入音频失败，请检查网络后继续上轮。');
    },
  );
}
btn('listen').onclick = async () => {
  if (!scene || ready || btn('listen').disabled) return;
  const id = epoch,
    r = records.real!;
  btn('listen').disabled = true;
  text('listen', '正在播放');
  const finish = (ok: boolean) => {
    if (id !== epoch) return;
    if (!ok) {
      show('setup');
      warn('声音未完整播放。本组不计分，继续时重新播放。');
      return;
    }
    ready = true;
    btn('listen').hidden = true;
    el('entry').hidden = false;
    text('instruction', '依次输入数字，没听清的位置选“不确定”。');
    edit('');
    if (el('entry').getBoundingClientRect().bottom > innerHeight)
      el('trial').scrollIntoView({ block: 'start', behavior: 'instant' });
  };
  try {
    if (!(await audio.play(stereo(scene, r.trials[r.answers.length].path), 1, finish))) finish(false);
  } catch {
    finish(false);
  }
};
function edit(key: string) {
  if (!ready || pane !== 'trial') return;
  answer = key ? (answer + key).slice(0, 3) : answer.slice(0, -1);
  text('answer', [...answer.padEnd(3, '_')].join(' '));
  btn('submit').disabled = answer.length !== 3;
  btn('undo').disabled = !answer;
  buttons('digit').forEach((b) => (b.disabled = answer.length === 3));
}
buttons('digit').forEach((b) => (b.onclick = () => edit(b.dataset.digit!)));
btn('undo').onclick = () => edit('');
btn('pause').onclick = () => {
  show('setup');
  warn('已暂停。未提交的这一组将重新播放。');
};
btn('submit').onclick = () => {
  const r = records.real!;
  if (!ready || !submit(r, answer)) return;
  if (r.answers.length === r.trials.length) show('records');
  else trial();
};
window.addEventListener('keydown', (e) => {
  if (!ready || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if (/^[0-9?]$/.test(e.key)) edit(e.key);
  if (e.key === 'Backspace') {
    e.preventDefault();
    edit('');
  }
});
choose();
