import {
  angleText,
  createSession,
  csv,
  cues,
  divideSpeech,
  lessons,
  mirror,
  nearest,
  route,
  rows,
  simulate,
  submit,
  wrap,
  bursts,
  type Lesson,
  type Method,
  type Route,
  type Stim,
  type Session,
  type Plan,
} from '../lib/spatial-hearing';
import { bankLength, checkBank, earCheck, render } from '../lib/speech-in-noise-audio';
import { fs, random } from '../lib/studio/core';
import { decodeClip } from './studio-audio';
import { place, spatialPlayer, type Input } from './spatial-audio';
import { draw, drawBands, geometry, type Scene } from './spatial-scene';
import { renderReport } from './spatial-report';

const id = (v: string) => document.getElementById(v)!;
const el = (v: string) => id('hp-' + v);
const btn = (v: string) => el(v) as HTMLButtonElement;
const field = (v: string) => el(v) as HTMLInputElement;
const val = (v: string) => field(v).value;
const num = (v: string) => +val(v);
const text = (v: string, s: string) => (el(v).textContent = s);
const buttons = (v: string) => document.querySelectorAll<HTMLButtonElement>('#spatial [data-' + v + ']');
const press = (b: Element, on: boolean) => b.setAttribute('aria-pressed', String(on));
const space = el('space') as HTMLCanvasElement,
  dial = el('dial') as HTMLCanvasElement;
const play = id('as-play') as HTMLButtonElement,
  audio = spatialPlayer();
const layers = ['explore', 'design', 'trial', 'report', 'methods'] as const;
type Pane = (typeof layers)[number];
type Source = 'real' | 'demo';
const book: { locate: Partial<Record<Source, Session>>; release: Partial<Record<Source, Session>> } = {
  locate: {},
  release: {},
};
const checked = new Set<number>();
let lesson: Lesson = 'field',
  pane: Pane = 'explore',
  source: Source = 'real';
let bank: Float32Array | undefined,
  loading = false;
let top = false,
  moving = false,
  running = false,
  frame = 0,
  generation = 0,
  sample = 0;
let answer = '',
  stage: 'listen' | 'ready' | 'feedback' | 'retry' = 'listen';
const task = () => (lesson === 'release' ? 'release' : 'locate');
const records = () => book[task()];
const real = () => records().real!;
const isSpeech = () => lesson === 'release' || lesson === 'bands';
const isTurn = () => lesson === 'turn';
const stim = () => val('stim') as Stim;
const method = () => (lesson === 'cues' || lesson === 'field' ? (val('method') as Method) : 'hrtf');
const yaw = () =>
  isTurn() && moving && running ? Math.round(35 * Math.sin((audio.elapsed() * Math.PI) / 2)) : num('yaw');
const voice = () => {
  const rand = random(7125 + sample * 65537);
  return Array.from({ length: 3 }, () => Math.floor(rand() * 10)).join('');
};
const direct = (ch: Float32Array[]): Input => ({
  data: ch[0],
  right: ch[1],
  method: 'direct',
  position: place(0),
});
function warning(s = '') {
  id('as-status').textContent = s;
  id('as-status').hidden = !s;
}
function stop() {
  generation++;
  audio.stop();
  running = false;
  cancelAnimationFrame(frame);
  play.textContent = '播放声音';
  press(play, false);
}
async function sound(inputs: Input[], loop: boolean, done: (ok: boolean) => void) {
  stop();
  const ticket = generation;
  warning();
  const finish = (ok: boolean) => {
    if (ticket !== generation) return;
    stop();
    done(ok);
  };
  try {
    await audio.play(inputs, loop, finish);
  } catch {
    finish(false);
    warning('无法播放。请确认浏览器允许播放声音，并支持 Web Audio。');
  }
}
async function loadSpeech() {
  if (bank || loading) return;
  loading = true;
  if (pane === 'explore') play.textContent = '载入录音…';
  try {
    const r = await fetch(id('spatial').dataset.bank!);
    if (!r.ok) throw Error();
    bank = checkBank(await decodeClip(await r.arrayBuffer(), bankLength / fs));
  } catch {
    if (isSpeech()) warning('普通话录音载入失败。点击重新载入，或先使用模拟数据。');
  } finally {
    loading = false;
    if (isSpeech() && pane === 'explore') play.textContent = bank ? '播放声音' : '重新载入';
    if (lesson === 'release' && pane === 'design') design();
  }
}

function scene(): Scene {
  return {
    az: num('az'),
    yaw: yaw(),
    elevation: num('elevation'),
    distance: num('distance'),
    top,
    masker: lesson === 'release',
    playing: running,
    time: audio.elapsed(),
  };
}
function values(entries: string[][]) {
  el('values').replaceChildren(
    ...entries.map(([title, value]) => {
      const d = document.createElement('div'),
        b = document.createElement('b');
      d.textContent = title;
      b.textContent = value;
      d.append(b);
      return d;
    }),
  );
}
function repaint() {
  if (pane === 'trial') {
    const t = real().trials[real().answers.length - (stage === 'feedback' ? 1 : 0)];
    if (task() === 'locate')
      draw(dial, {
        ...scene(),
        blind: true,
        yaw: 0,
        elevation: 0,
        answer: answer === '' ? undefined : +answer,
        truth: stage === 'feedback' ? t.az : undefined,
      });
  }
  if (pane !== 'explore') return;
  if (lesson === 'bands') drawBands(space, num('split'), val('route') as Route);
  else draw(space, scene());
}
function update() {
  const s = scene(),
    relative = wrap(s.az - s.yaw);
  if (isTurn() && moving && running) set('yaw', s.yaw);
  for (const key of ['az', 'distance', 'yaw', 'snr', 'split', 'elevation']) {
    const n = key === 'yaw' ? s.yaw : num(key);
    text(
      'read-' + key,
      key === 'distance'
        ? n.toFixed(1) + ' m'
        : key === 'snr'
          ? n + ' dB'
          : key === 'split'
            ? n + ' Hz'
            : angleText(n),
    );
  }
  if (s.masker) {
    values([
      ['目标数字', voice()],
      ['干扰方位', angleText(s.az)],
      ['输入信噪比', num('snr') + ' dB'],
    ]);
    audio.move(1, place(s.az));
  } else if (lesson === 'bands') {
    const parts = {
      low: ['低频', '静音'],
      high: ['静音', '高频'],
      split: ['低频', '高频'],
      swap: ['高频', '低频'],
      full: ['全频', '全频'],
    }[val('route') as Route];
    values([
      ['左耳', parts[0]],
      ['目标数字', voice()],
      ['右耳', parts[1]],
    ]);
  } else {
    if (lesson === 'cues') {
      const d = cues(relative, method());
      values([
        ['右减左 · ITD', d.itd + ' μs'],
        ['左减右 · ILD', d.ild + ' dB'],
        [
          '线索关系',
          d.itd * d.ild < 0 ? '冲突' : d.itd * d.ild > 0 ? '一致' : d.itd || d.ild ? '单一差异' : '无差异',
        ],
      ]);
    } else
      values([
        ['相对头部', angleText(relative)],
        ['水平距离', (s.distance * Math.cos((s.elevation * Math.PI) / 180)).toFixed(2) + ' m'],
        ['相对高度', (s.distance * Math.sin((s.elevation * Math.PI) / 180)).toFixed(2) + ' m'],
      ]);
    audio.move(0, place(relative, s.elevation, s.distance));
  }
  repaint();
}
new ResizeObserver(repaint).observe(space);
new ResizeObserver(repaint).observe(dial);

function speechInputs(target: string, seed: number, az: number, snr: number, layer = 'mix'): Input[] {
  const mix = render(bank!, { target, noise: 'steady', phase: 'same', noiseSeed: seed, snr });
  return [mix.speech, mix.masker].map((data, i) => ({
    method: 'hrtf',
    position: place(i ? az : 0),
    data: data.map((v) =>
      (i === 0 && layer === 'masker') || (i === 1 && layer === 'speech') ? 0 : v * mix.scale,
    ),
  }));
}
function listen() {
  if (running) {
    stop();
    update();
    return;
  }
  if (isSpeech() && !bank) {
    void loadSpeech();
    return;
  }
  const s = scene();
  let inputs: Input[];
  if (lesson === 'bands') {
    const x = render(bank!, { target: voice(), phase: 'same', snr: 8, noiseSeed: 1, noise: 'steady' });
    const parts = divideSpeech(
      x.speech.map((v) => v * x.scale),
      num('split'),
    );
    inputs = [direct(route(parts, val('route') as Route))];
  } else if (s.masker) inputs = speechInputs(voice(), 405 + sample, s.az, num('snr'), val('layer'));
  else
    inputs = [
      { data: bursts(stim()), method: method(), position: place(wrap(s.az - s.yaw), s.elevation, s.distance) },
    ];
  void sound(inputs, !isSpeech(), () => update());
  running = true;
  play.textContent = '停止';
  press(play, true);
  function tick() {
    if (!running) return;
    if (isTurn() && moving) update();
    else repaint();
    frame = requestAnimationFrame(tick);
  }
  tick();
}
play.onclick = listen;
function set(key: string, v: string | number) {
  field(key).value = String(v);
}
function option(label: string, handler: () => void) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = handler;
  el('presets').append(b);
}
function changeLayer(key: string, v: string | number) {
  const again = running;
  stop();
  set(key, v);
  update();
  if (again) listen();
}
function configure() {
  moving = false;
  top = false;
  sample = 0;
  const controls: Record<Lesson, string[]> = {
    field: ['stim', 'method', 'az', 'elevation', 'distance', 'yaw'],
    cues: ['stim', 'method', 'az'],
    turn: ['stim', 'az', 'yaw'],
    bands: ['route', 'split'],
    release: ['layer', 'az', 'snr'],
    locate: [],
  };
  for (const box of buttons('control')) box.hidden = !controls[lesson].includes(box.dataset.control!);
  for (const [key, v] of Object.entries({
    stim: 'noise',
    method: lesson === 'cues' ? 'both' : 'hrtf',
    route: 'split',
    layer: 'mix',
    az: lesson === 'field' ? 55 : lesson === 'release' ? 60 : 35,
    elevation: lesson === 'field' ? 15 : 0,
    distance: isSpeech() ? 1 : 2.2,
    yaw: 0,
    split: 1400,
    snr: -6,
  }))
    set(key, v);
  for (const item of fieldOptions('method')) {
    const spatial = ['hrtf', 'left', 'right'].includes(item.value);
    item.hidden = lesson === 'field' ? !spatial : spatial;
    item.disabled = item.hidden;
  }
  el('views').hidden = lesson === 'bands';
  const other = el('other');
  other.hidden = !isSpeech();
  text('source-label', lesson === 'bands' ? '左耳' : lesson === 'release' ? '目标数字' : '声源');
  text('other', lesson === 'bands' ? '右耳' : '干扰声');
  text('settings', lessons[lesson][0] + '设置');
  text('label-az', lesson === 'release' ? '干扰方位' : '声源方位');
  text('guide', lessons[lesson][2]);
  text(
    'tip',
    {
      field: '拖动声源的地面投影，或拖动耳机转头',
      turn: '拖动耳机转头，声源固定在原处',
      cues: '正值对应左耳先到或左耳更响',
      bands: '频带示意 · 分频点两侧有过渡带',
      release: '拖动橙色干扰声，目标固定在正前方',
      locate: '',
    }[lesson],
  );
  text(
    'action',
    lesson === 'release' ? '开始空间听辨 →' : lesson === 'bands' ? '比较两种空间布局 →' : '试试隐藏声源定位 →',
  );
  el('action').onclick = () => {
    if (lesson === 'release') {
      const a = num('az');
      const opt = el('angle') as HTMLSelectElement;
      for (const custom of opt.querySelectorAll('[data-custom]')) custom.remove();
      if (Math.abs(a) >= 15) {
        if (!fieldOptions('angle').some((o) => +o.value === a)) {
          const extra = new Option(angleText(a), String(a));
          extra.dataset.custom = '1';
          opt.add(extra);
        }
        set('angle', a);
      } else set('angle', 60);
      set('level', num('snr'));
      show('design');
    } else location.hash = lesson === 'bands' ? 'release' : 'locate';
  };
  el('presets').replaceChildren();
  if (lesson === 'bands') {
    option('交换耳别', () => changeLayer('route', val('route') === 'swap' ? 'split' : 'swap'));
    option('完整语音', () => changeLayer('route', 'full'));
  } else if (lesson === 'release') {
    for (const [label, az] of [
      ['同向', 0],
      ['左侧', -90],
      ['右侧', 90],
    ] as const)
      option(label, () => {
        set('az', az);
        update();
      });
  } else {
    option('前后镜像', () => {
      set('az', mirror(num('az')));
      update();
    });
    option('左右互换', () => {
      set('az', -num('az'));
      update();
    });
    if (isTurn())
      option('自动转头', () => {
        moving = !moving;
        const toggle = el('presets').lastElementChild!;
        toggle.textContent = moving ? '停止转头' : '自动转头';
        press(toggle, moving);
        if (moving && !running) listen();
        update();
      });
    if (lesson === 'cues') option('制造冲突', () => changeLayer('method', 'conflict'));
  }
  if (isSpeech())
    option('换一组', () => {
      stop();
      sample++;
      update();
    });
  buttons('view').forEach((b) => press(b, b.dataset.view === 'side'));
  space.style.cursor = lesson === 'bands' ? 'default' : 'crosshair';
  space.style.touchAction = lesson === 'bands' ? 'auto' : 'none';
  space.setAttribute('aria-label', lesson === 'bands' ? '左右耳频带分配图' : '声源位置图，可使用参数滑块调整');
  if (isSpeech()) void loadSpeech();
  update();
}
function fieldOptions(name: string) {
  return [...(el(name) as HTMLSelectElement).options];
}
function manual() {
  if (moving) {
    moving = false;
    const toggle = el('presets').lastElementChild!;
    toggle.textContent = '自动转头';
    press(toggle, false);
  }
}
for (const input of el('controls').querySelectorAll<HTMLInputElement | HTMLSelectElement>('select,input')) {
  let replayAfterEdit = false;
  input.oninput = () => {
    if (input.id === 'hp-yaw') manual();
    if (input.tagName === 'SELECT') changeLayer(input.id.slice(3), input.value);
    else {
      if ((input.id === 'hp-split' || input.id === 'hp-snr') && running) {
        replayAfterEdit = true;
        stop();
      }
      update();
    }
  };
  input.onchange = () => {
    if (replayAfterEdit && pane === 'explore' && !input.closest('[hidden]')) listen();
    replayAfterEdit = false;
  };
}
btn('reset').onclick = () => {
  stop();
  configure();
};
buttons('view').forEach(
  (b) =>
    (b.onclick = () => {
      top = b.dataset.view === 'top';
      buttons('view').forEach((v) => press(v, b === v));
      repaint();
    }),
);
function pointer(canvas: HTMLCanvasElement, e: PointerEvent) {
  const box = canvas.getBoundingClientRect();
  return { x: e.clientX - box.left, y: e.clientY - box.top };
}
let drag: 'head' | 'source' | null = null;
let grabX = 0,
  grabY = 0;
function reposition(e: PointerEvent) {
  if (!drag) return;
  const m = geometry(space.clientWidth, space.clientHeight, scene()),
    p = pointer(space, e);
  if (Math.hypot(p.x + grabX - m.x, p.y + grabY - m.y) < 9) return;
  const at = m.locate(p.x + grabX, p.y + grabY);
  if (drag === 'head') {
    manual();
    set('yaw', Math.max(-90, Math.min(90, at.az)));
  } else {
    set('az', at.az);
    if (lesson === 'field') set('distance', at.distance);
  }
  update();
}
space.onpointerdown = (e) => {
  if (lesson === 'bands') return;
  const p = pointer(space, e);
  const s = scene(),
    plot = geometry(space.clientWidth, space.clientHeight, s);
  const marker = plot.point(s.az, s.distance, s.elevation);
  const grabbed = lesson === 'field' && Math.hypot(p.x - marker.x, p.y - marker.y) < 18;
  const foot = plot.point(s.az, s.distance * Math.cos((s.elevation * Math.PI) / 180));
  grabX = grabbed ? foot.x - p.x : 0;
  grabY = grabbed ? foot.y - p.y : 0;
  drag =
    !grabbed &&
    (isTurn() || lesson === 'field') &&
    Math.hypot(p.x - space.clientWidth / 2, p.y - space.clientHeight / 2) < 24
      ? 'head'
      : 'source';
  space.setPointerCapture(e.pointerId);
  if (drag === 'source') reposition(e);
};
space.onpointermove = reposition;
space.onlostpointercapture = () => (drag = null);

function show(next: Pane) {
  stop();
  warning();
  pane = next;
  buttons('ear').forEach((b) => (b.disabled = pane === 'trial'));
  for (const k of layers) el(k).hidden = k !== pane;
  press(btn('lesson'), pane === 'explore' || pane === 'design' || pane === 'trial');
  press(btn('results'), pane === 'report');
  press(btn('notes'), pane === 'methods');
  if (pane === 'explore') update();
  if (pane === 'design') design();
  if (pane === 'report') report();
  if (pane === 'trial') prepare();
  const visible = el(pane);
  if (visible.getBoundingClientRect().top < 78 || (pane === 'trial' && innerWidth <= 790))
    visible.scrollIntoView({ behavior: 'instant', block: 'start' });
}
function choose() {
  const hash = location.hash.slice(1);
  lesson = Object.hasOwn(lessons, hash) ? (hash as Lesson) : 'field';
  buttons('task').forEach((b) =>
    b.dataset.task === lesson ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'),
  );
  buttons('read').forEach((b) => (b.hidden = b.dataset.read !== lesson && b.dataset.read !== 'field'));
  text('question', lessons[lesson][1]);
  text('lesson', lesson === 'locate' ? '实验设计' : '参数探索');
  text('results', lesson === 'release' ? '识别记录' : '定位记录');
  source = records().real ? 'real' : records().demo ? 'demo' : 'real';
  set('reps', lesson === 'release' ? 5 : 1);
  set('compare', 'hrtf');
  btn('back').hidden = lesson === 'locate';
  show(lesson === 'locate' ? 'design' : 'explore');
  if (lesson !== 'locate') configure();
}
btn('lesson').onclick = () => show(lesson === 'locate' ? 'design' : 'explore');
btn('results').onclick = () => show('report');
btn('notes').onclick = () => show('methods');
btn('back').onclick = () => show('explore');
buttons('task').forEach(
  (b) =>
    (b.onclick = () => {
      if (b.dataset.task === lesson) btn('lesson').click();
    }),
);
window.addEventListener('hashchange', choose);

function plan(): Plan {
  return {
    task: task(),
    comparison: val('compare') as Method,
    stim: val('kind') as Stim,
    seed: num('seed'),
    repeats: num('reps'),
    separation: num('angle'),
    snr: num('level'),
  };
}
function design() {
  const loc = task() === 'locate',
    p = plan(),
    old = records().real;
  const valid = checked.size === 2 && field('confirm').checked && (loc || !!bank);
  text('plan-title', loc ? '八方位定位练习' : '同向与分开 · 听辨数字');
  text(
    'plan-text',
    loc
      ? '正前方为 0°。头部固定朝前，每轮覆盖全部八个方向。可加入另一种条件，按随机顺序交错呈现。'
      : '目标固定在正前方，背景噪声在正前方或选定的另一方向。每轮两组，随机安排先后。',
  );
  for (const name of ['kind-label', 'compare-label']) el(name).hidden = !loc;
  for (const name of ['angle-label', 'snr-label']) el(name).hidden = loc;
  text('count', '共 ' + p.repeats * (loc ? (p.comparison === 'hrtf' ? 8 : 16) : 2) + ' 组');
  text(
    'rule',
    loc
      ? '每次听四个短声。听完后在图中或按钮上选择方位，提交后查看角误差。'
      : '每次听三个数字，等待播放结束后按顺序选择。数字可以重复，三项全部正确才算整组答对。',
  );
  field('confirm').disabled = checked.size !== 2;
  btn('start').disabled = !valid;
  text('start', !loc && !bank ? '等待录音载入' : old ? '重新开始' : '开始本人实验');
  btn('resume').hidden = !old || old.answers.length === old.trials.length;
  btn('resume').disabled = !valid;
  el('existing').hidden = !old;
  if (old)
    text(
      'existing',
      '上轮本人作答 ' +
        old.answers.length +
        ' / ' +
        old.trials.length +
        ' 组，种子 ' +
        old.plan.seed +
        '。继续上轮时沿用原设置。',
    );
}
buttons('ear').forEach(
  (b) =>
    (b.onclick = () => {
      if (pane === 'trial') return;
      const index = Number(b.dataset.ear);
      void sound([direct(earCheck(index))], false, (ok) => {
        if (ok) {
          checked.add(index);
          b.textContent = (index ? '右耳' : '左耳') + ' ✓';
        }
        if (pane === 'design') design();
        if (pane === 'explore') update();
      });
    }),
);
for (const key of ['confirm', 'reps', 'compare']) field(key).onchange = design;
btn('random').onclick = () => set('seed', 1 + Math.floor(Math.random() * 999999));
function start(demo: boolean) {
  if (!field('seed').reportValidity()) return;
  source = demo ? 'demo' : 'real';
  records()[source] = demo ? simulate(plan()) : createSession(plan());
  show(demo ? 'report' : 'trial');
  if (!demo) playTrial();
}
btn('start').onclick = () => start(false);
btn('demo').onclick = () => start(true);
btn('resume').onclick = () => {
  source = 'real';
  show('trial');
  playTrial();
};
btn('pause').onclick = () => show('report');
function renderAnswer() {
  const loc = task() === 'locate',
    ok = stage === 'ready',
    done = stage === 'feedback';
  const current = real(),
    n = current.answers.length;
  const choice = loc ? answer !== '' : answer.length === 3;
  buttons('dir').forEach((b) => {
    b.disabled = !ok;
    press(b, b.dataset.dir === answer);
  });
  buttons('num').forEach((b) => (b.disabled = !ok || choice));
  el('key').hidden = !done || !loc;
  btn('undo').hidden = loc || done;
  btn('undo').disabled = !ok || !answer;
  btn('submit').disabled = !done && (!ok || !choice);
  text('submit', done ? (n === current.trials.length ? '查看结果' : '下一组') : '提交');
  btn('replay').hidden = done;
  text('replay', stage === 'listen' ? '停止' : stage === 'retry' ? '重新播放' : '重播');
  text(
    'prompt',
    done
      ? '本组反馈'
      : stage === 'listen'
        ? '正在播放，请听…'
        : stage === 'retry'
          ? '播放中断，请重听'
          : loc
            ? '声音来自哪个方向？'
            : '请按顺序选择三个数字',
  );
  if (!loc) {
    const v = el('digits');
    v.replaceChildren();
    for (let i = 0; i < 3; i++) {
      const b = document.createElement('b');
      b.textContent = answer[i] ?? '·';
      v.append(b);
    }
  }
  const bar = el('bar') as HTMLProgressElement;
  bar.max = current.trials.length;
  bar.value = n;
  repaint();
}
function prepare() {
  const loc = task() === 'locate',
    s = real();
  text('progress', '第 ' + (s.answers.length + 1) + ' / ' + s.trials.length + ' 组');
  el('arrows').hidden = dial.hidden = !loc;
  el('pad').hidden = el('digits').hidden = loc;
  answer = '';
  stage = 'retry';
  text('feedback', '');
  renderAnswer();
}
function playTrial() {
  const s = real(),
    t = s.trials[s.answers.length];
  if (!t || stage === 'feedback') return;
  if (stage === 'listen') {
    stop();
    stage = 'retry';
    renderAnswer();
    return;
  }
  const inputs: Input[] =
    s.plan.task === 'locate'
      ? [{ data: bursts(s.plan.stim, t.seed), method: t.method, position: place(t.az) }]
      : speechInputs(t.target, t.seed, t.az, s.plan.snr);
  stage = 'listen';
  renderAnswer();
  void sound(inputs, false, (ok) => {
    stage = ok ? 'ready' : 'retry';
    renderAnswer();
  });
}
btn('replay').onclick = playTrial;
function pick(v: string) {
  if (stage !== 'ready') return;
  if (task() === 'locate') answer = v;
  else if (answer.length < 3) answer += v;
  renderAnswer();
}
buttons('dir').forEach((b) => (b.onclick = () => pick(b.dataset.dir!)));
buttons('num').forEach((b) => (b.onclick = () => pick(b.dataset.num!)));
dial.onpointerdown = (e) => {
  if (stage !== 'ready') return;
  const p = pointer(dial, e),
    m = geometry(dial.clientWidth, dial.clientHeight, { ...scene(), blind: true, elevation: 0 });
  if (Math.hypot(p.x - m.x, p.y - m.y) > m.r * 0.34) pick(String(nearest(m.locate(p.x, p.y).az)));
};
btn('undo').onclick = () => {
  answer = answer.slice(0, -1);
  renderAnswer();
};
window.addEventListener('keydown', (e) => {
  if (
    pane !== 'trial' ||
    stage !== 'ready' ||
    task() !== 'release' ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.repeat
  )
    return;
  if (/^[0-9]$/.test(e.key)) pick(e.key);
  if (e.key === 'Backspace') {
    e.preventDefault();
    btn('undo').click();
  }
});
btn('submit').onclick = () => {
  const s = real();
  if (stage === 'feedback') {
    if (s.answers.length === s.trials.length) show('report');
    else {
      prepare();
      playTrial();
    }
    return;
  }
  if (stage !== 'ready') return;
  submit(s, answer);
  stage = 'feedback';
  const r = rows(s).at(-1)!;
  text(
    'feedback',
    s.plan.task === 'locate'
      ? '目标 ' +
          angleText(r.az) +
          '，选择 ' +
          angleText(+r.answer) +
          '。绝对误差 ' +
          Math.abs(r.error!) +
          '°' +
          (r.confusion ? '，跨越前后半平面。' : '。')
      : '目标 ' + r.target + '，选择 ' + r.answer + '。答对 ' + r.words + ' / 3 项。',
  );
  renderAnswer();
};
function report() {
  const s = records()[source];
  text('report-title', task() === 'locate' ? '隐藏声源定位' : '空间去掩蔽');
  buttons('source').forEach((b) => press(b, b.dataset.source === source));
  el('summary').replaceChildren();
  if (s) renderReport(el('summary'), s);
  else
    text(
      'summary',
      source === 'real'
        ? '暂无本人作答。可以开始一轮实验或先查看模拟数据。'
        : '暂无模拟数据。可在实验设计中生成一轮结果。',
    );
  btn('export').hidden = !s?.answers.length;
}
buttons('source').forEach(
  (b) =>
    (b.onclick = () => {
      source = b.dataset.source as Source;
      report();
    }),
);
btn('again').onclick = () => {
  if (lesson !== 'locate' && lesson !== 'release') location.hash = 'locate';
  else show('design');
};
btn('export').onclick = () => {
  const s = records()[source]!;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF', csv(s)], { type: 'text/csv;charset=utf-8' }));
  a.download = 'spatial-' + task() + '-' + source + '-' + s.plan.seed + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
choose();
