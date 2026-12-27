import { scenes, defaults, conditions, unit, type Scene, type SceneId } from '../data/scene';
import { prepareSpeech, renderScene, mix, type Stimulus, type Pair } from '../lib/scene-audio';
import { design, mark, csv, simulate, analysisCode, type Run, type Change, type Answer } from '../lib/scene-run';
import { player, decodeClip } from './studio-audio';
import { plotScene } from './scene-plot';
import { results } from './scene-results';

const el = (id: string) => document.getElementById('as-' + id)!;
const btn = (id: string) => el(id) as HTMLButtonElement;
const put = (id: string, value: string) => (el(id).textContent = value);
const list = (name: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('#scene-lab [data-' + name + ']'));
const press = (node: HTMLElement, on: boolean) => node.setAttribute('aria-pressed', String(on));
const canvas = el('canvas') as HTMLCanvasElement;
const seed = el('seed') as HTMLInputElement;
const repeats = el('repeats') as HTMLSelectElement;
const audio = player();
type Mode = 'explore' | 'run' | 'simulate' | 'results' | 'paper' | 'trial';
type Source = 'demo' | 'real';
type Solo = -1 | 0 | 1;
type Phase = 'waiting' | 'loading' | 'playing' | 'answer';
type Records = Partial<Record<Source, Run>>;
const historyByScene = new Map<SceneId, Records>();
const settings = new Map<SceneId, number[]>();
let scene: Scene = scenes[0],
  values = defaults(scene),
  mode: Mode = 'explore',
  solo: Solo = -1;
let records: Records = {},
  source: Source = 'real';
let speech: Pair | undefined, loading: Promise<Pair> | undefined;
let demo: Stimulus | undefined, xAt: ((t: number) => number) | undefined;
let playing = false,
  frame = 0,
  revision = 0;
let phase: Phase = 'waiting',
  changes: Change[] = [],
  offset = 0,
  duration = 0;
const isContinuous = () => scene.id === 'switching';

function message(text = '') {
  put('status', text);
  el('status').hidden = !text;
}
function control(label: string, action: () => void) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = action;
  return b;
}
function clock(t: number) {
  const total = demo?.duration ?? 0;
  el('elapsed').style.width = (total ? (100 * t) / total : 0) + '%';
  put('time', t.toFixed(1) + ' / ' + total.toFixed(1) + ' s');
  el('cursor').hidden = !playing || !xAt;
  if (xAt) el('cursor').style.left = xAt(t) + 'px';
}
function reflectPlay() {
  put('play', playing ? '停止播放' : '播放声音');
  press(btn('play'), playing);
  put('preview', playing ? '停止播放' : '单听目标句');
}
function stop() {
  revision++;
  playing = false;
  audio.stop();
  cancelAnimationFrame(frame);
  reflectPlay();
  clock(0);
}
function getSpeech() {
  return (loading ??= (async () => {
    const res = await fetch(document.getElementById('scene-lab')!.dataset.speech!);
    if (!res.ok) throw Error('speech');
    const sample = prepareSpeech(await decodeClip(await res.arrayBuffer(), 6));
    speech = sample;
    return sample;
  })().finally(() => (loading = undefined)));
}
function redraw() {
  if (mode === 'explore' && demo) {
    xAt = plotScene(canvas, demo, solo);
    clock(playing ? audio.elapsed() : 0);
  }
}
new ResizeObserver(redraw).observe(canvas);

async function explore() {
  stop();
  message();
  const ticket = revision;
  const knobs = Array.from(el('knobs').querySelectorAll('input'));
  knobs.forEach((n, i) => {
    n.value = String(values[i]);
    el('knobs').querySelectorAll('output')[i].textContent = unit(scene, i, values[i]);
  });
  Array.from(el('presets').children).forEach((b, i) =>
    press(
      b as HTMLElement,
      scene.comparisons[i][1].every((v, j) => v === values[j]),
    ),
  );
  Array.from(el('layers').children).forEach((b, i) => press(b as HTMLElement, i - 1 === solo));
  btn('play').disabled = false;
  if (scene.id === 'cocktail' && !speech) {
    demo = undefined;
    btn('play').disabled = true;
    put('play', '语音载入中…');
    canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height);
    put('readings', '正在载入站内语音…');
    try {
      await getSpeech();
    } catch {
      if (ticket === revision) {
        put('readings', '语音暂时不可用，请点击重试。');
        put('play', '重试载入');
      }
      return;
    } finally {
      if (ticket === revision) btn('play').disabled = false;
    }
    if (ticket !== revision) return;
    reflectPlay();
  }
  demo = renderScene(scene.id, values, 1971, true, speech);
  put('chart-title', demo.tones.length ? '频率 × 时间' : '两路波形');
  put('readings', demo.description);
  canvas.setAttribute(
    'aria-label',
    scene.title + '，' + demo.description + '，时长 ' + demo.duration.toFixed(2) + ' 秒',
  );
  redraw();
}
function setup() {
  put('a', scene.layers[0]);
  put('b', scene.layers[1]);
  put('guide', scene.guide);
  el('license').hidden = scene.id !== 'cocktail';
  el('knobs').replaceChildren(
    ...scene.knobs.map(([name, , min, max, step], i) => {
      const label = document.createElement('label'),
        line = document.createElement('span'),
        slider = document.createElement('input');
      line.className = 'as-line';
      line.append(name, document.createElement('output'));
      Object.assign(slider, { type: 'range', min, max, step, value: values[i] });
      slider.setAttribute('aria-label', name);
      slider.oninput = () => {
        values[i] = slider.valueAsNumber;
        explore();
      };
      label.append(line, slider);
      return label;
    }),
  );
  el('presets').replaceChildren(
    ...scene.comparisons.map(([name, v]) =>
      control(name, () => {
        values = [...v];
        solo = -1;
        explore();
      }),
    ),
  );
  el('layers').replaceChildren(
    ...['混合', ...scene.layers].map((label, i) =>
      control(label, () => {
        solo = (i - 1) as Solo;
        explore();
      }),
    ),
  );
  explore();
}
async function listen(stim: Stimulus, layer: Solo, trial = false) {
  const ticket = revision;
  playing = true;
  reflectPlay();
  try {
    const ok = await audio.play(mix(stim, layer), stim.scale, (complete) => {
      if (ticket !== revision) return;
      playing = false;
      cancelAnimationFrame(frame);
      reflectPlay();
      clock(complete ? stim.duration : 0);
      if (trial) finished(complete);
    });
    if (ticket !== revision) return;
    if (!ok) throw Error('interrupted');
    if (trial) {
      phase = 'playing';
      updateTrial();
    } else if (mode === 'explore') {
      const tick = () => {
        if (!playing || ticket !== revision) return;
        clock(Math.min(stim.duration, audio.elapsed()));
        frame = requestAnimationFrame(tick);
      };
      tick();
    }
  } catch {
    if (ticket === revision) {
      stop();
      if (trial) finished(false);
      message('播放未能开始，请检查浏览器的声音权限后重试。');
    }
  }
}
btn('play').onclick = () => {
  if (playing) return stop();
  if (!demo) {
    explore();
    return;
  }
  message();
  listen(demo, solo);
};
btn('reset').onclick = () => {
  values = defaults(scene);
  solo = -1;
  explore();
};
btn('preview').onclick = async () => {
  if (playing) return stop();
  const ticket = revision;
  try {
    const clip = speech ?? (await getSpeech());
    if (ticket === revision) listen(renderScene('cocktail', [0, 0], 1, false, clip), 0);
  } catch {
    if (ticket === revision) message('语音载入失败，请重试。');
  }
};

const plan = () =>
  isContinuous()
    ? '固定序列，多次记录同一刺激的听法变化。'
    : '只改变' + scene.knobs[0][0] + '，条件为 ' + scene.levels.map((v) => unit(scene, 0, v)).join('、') + '。';
function updatePlan() {
  const n = conditions(scene, values).length * Number(repeats.value);
  put('trial-count', '共 ' + n + ' 次');
  const preview = mode === 'simulate';
  put(
    'task',
    preview
      ? '按预设的教学概率生成应答与反应时。模拟不会播放声音，也不会混入本人记录。只用来练习读图和分析。'
      : scene.prompt +
          ' ' +
          (isContinuous() ? '播放中按 1 或 2，改变听法时再按。' : '听完后按 1 或 2 作答。') +
          ' 各试次由你手动开始。',
  );
  put('start', preview ? '生成模拟数据' : records.real?.rows.length ? '重新开始' : '开始并播放');
}
function configure() {
  const preview = mode === 'simulate';
  const old = records[preview ? 'demo' : 'real'];
  put(
    'design-title',
    preview ? '模拟被试 · 教学数据' : '正式实验 · ' + (isContinuous() ? '连续报告' : '随机顺序'),
  );
  put('plan', plan());
  const fixed = scene.knobs.map((k, i) => k[0] + ' ' + unit(scene, i, values[i])).slice(isContinuous() ? 0 : 1);
  put('fixed', '保持不变 · ' + fixed.join(' · '));
  el('preview').hidden = preview || scene.id !== 'cocktail';
  const resume = !preview && !!old && old.rows.length < old.trials.length;
  el('resume').hidden = !resume;
  el('existing').hidden = !old?.rows.length && !resume;
  if (old)
    put(
      'existing',
      '本模块已完成 ' +
        old.rows.length +
        ' / ' +
        old.trials.length +
        ' 次' +
        (preview ? '模拟' : '本人') +
        '作答。' +
        (resume ? '继续上轮会沿用原来的参数和顺序。' : '') +
        '新一轮会替换这组记录，请先导出。',
    );
  updatePlan();
}
repeats.onchange = updatePlan;
btn('resume').onclick = () => {
  const r = records.real;
  if (!r || r.rows.length >= r.trials.length) return;
  source = 'real';
  show('trial');
  playTrial();
};
btn('randomize').onclick = () => (seed.value = String(1 + Math.floor(Math.random() * 999999)));
btn('start').onclick = async () => {
  if (!seed.reportValidity()) return;
  const n = Number(repeats.value),
    key = seed.valueAsNumber;
  stop();
  message();
  if (mode === 'simulate') {
    records.demo = simulate(scene, values, n, key);
    source = 'demo';
    show('results');
    return;
  }
  if (mode !== 'run') return;
  const ticket = revision;
  if (scene.id === 'cocktail' && !speech) {
    try {
      await getSpeech();
    } catch {
      if (ticket === revision) message('无法加载语音，请检查网络后重试。');
      return;
    }
  }
  if (ticket !== revision) return;
  records.real = design(scene, values, n, key);
  source = 'real';
  show('trial');
  playTrial();
};
function updateTrial() {
  const r = records.real!,
    continuous = isContinuous();
  const count = r.rows.length;
  put('progress', '第 ' + (count + 1) + ' / ' + r.trials.length + ' 次');
  const p = el('completed') as HTMLProgressElement;
  p.max = r.trials.length;
  p.value = count;
  put('prompt', scene.prompt);
  put(
    'phase',
    phase === 'waiting'
      ? '准备好后再开始下一次。'
      : phase === 'answer'
        ? '请按 1 或 2，或点选下方回答。'
        : phase === 'loading'
          ? '准备播放…'
          : continuous
            ? '聆听中 · ' + (changes.length ? '已切换 ' + (changes.length - 1) + ' 次' : '先报告当前听法')
            : '正在播放，请听到结束。',
  );
  const allowed = continuous ? phase === 'playing' : phase === 'answer';
  list('answer').forEach((node, i) => {
    const b = node as HTMLButtonElement;
    b.textContent = i + 1 + '　' + scene.answers[i];
    b.disabled = !allowed;
    press(b, continuous && phase === 'playing' && changes.at(-1)?.answer === i);
  });
  btn('next').hidden = phase !== 'waiting';
  put(
    'trial-tip',
    continuous
      ? '从首次报告起计时。重复同一选项不会增加切换次数。'
      : '从播放结束到作答计时。听完再选，作答后不会自动播放。',
  );
}
function playTrial() {
  stop();
  message();
  const r = records.real!,
    trial = r.trials[r.rows.length];
  const stim = renderScene(scene.id, trial.values, trial.seed, trial.target, speech);
  duration = stim.duration;
  changes = [];
  phase = 'loading';
  updateTrial();
  listen(stim, -1, true);
}
function finished(complete: boolean) {
  if (!complete || document.hidden || (isContinuous() && !changes.length)) {
    phase = 'waiting';
    changes = [];
    updateTrial();
    put(
      'phase',
      complete && !document.hidden ? '没有收到报告，请重播并在播放时按键。' : '播放中断，本次未计入，请重播。',
    );
    put('next', '重播本次');
    return;
  }
  if (isContinuous()) {
    save(changes.at(-1)!.answer, changes[0].at);
    return;
  }
  phase = 'answer';
  updateTrial();
  offset = performance.now();
}
function save(answer: Answer, rt: number) {
  const run = records.real!;
  run.rows.push({ ...run.trials[run.rows.length], rt, answer, changes, seconds: duration });
  changes = [];
  phase = 'waiting';
  if (run.rows.length === run.trials.length) {
    show('results');
    return;
  }
  put('next', '播放下一次');
  updateTrial();
  btn('next').focus({ preventScroll: true });
}
function answer(a: Answer) {
  if (mode !== 'trial') return;
  if (isContinuous()) {
    const at = audio.elapsed();
    if (phase !== 'playing' || at <= 0 || at >= duration) return;
    mark(changes, at, a);
    updateTrial();
  } else if (phase === 'answer') save(a, (performance.now() - offset) / 1000);
}
btn('next').onclick = playTrial;
btn('abort').onclick = () => show('results');
list('answer').forEach((b, i) => (b.onclick = () => answer(i as Answer)));
document.addEventListener('keydown', (e) => {
  if (mode === 'trial' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && ['1', '2'].includes(e.key)) {
    e.preventDefault();
    answer(e.key === '1' ? 0 : 1);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'trial' && phase === 'answer') finished(false);
});
function report() {
  const run = records[source];
  list('source').forEach((b) => press(b, b.dataset.source === source));
  const label = source === 'demo' ? '教学模拟数据' : '本人作答';
  el('data').hidden = !run?.rows.length;
  el('empty').hidden = !!run?.rows.length;
  if (!run?.rows.length) {
    put('result-status', label + ' · 本模块暂无记录。');
    return;
  }
  put(
    'result-status',
    label +
      ' · 已完成 ' +
      run.rows.length +
      ' / ' +
      run.trials.length +
      ' 次 · 种子 ' +
      run.seed +
      (run.rows.length < run.trials.length ? ' · 提前结束，仅统计已完成试次' : ''),
  );
  results(scene, run, el('analysis'), el('rows'));
}
function download(name: string, type: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
list('source').forEach(
  (b) =>
    (b.onclick = () => {
      source = b.dataset.source as Source;
      report();
    }),
);
btn('again').onclick = () => show(source === 'demo' ? 'simulate' : 'run');
btn('export').onclick = () =>
  download(
    'scene-' + scene.id + '-' + source + '-' + records[source]!.seed + '.csv',
    'text/csv;charset=utf-8',
    csv(scene, records[source]!),
  );
btn('python').onclick = () => download('scene.py', 'text/plain;charset=utf-8', analysisCode);
btn('recreate').onclick = () => {
  values = defaults(scene);
  solo = -1;
  seed.value = '1971';
  repeats.value = '2';
  show('run');
};
function show(next: Mode) {
  stop();
  message();
  mode = next;
  list('mode').forEach((b) => press(b, b.dataset.mode === (next === 'trial' ? 'run' : next)));
  for (const id of ['explore', 'design', 'trial', 'results', 'paper']) {
    el(id).hidden = id !== next && !(id === 'design' && (next === 'run' || next === 'simulate'));
  }
  if (next === 'explore') setup();
  if (document.querySelector('.as-modes')!.getBoundingClientRect().top < 66) {
    document.querySelector('.as-modes')!.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  if (next === 'run' || next === 'simulate') configure();
  if (next === 'results') report();
  if (next === 'paper') {
    const link = el('citation') as HTMLAnchorElement;
    link.href = scene.paper[1];
    link.textContent = scene.paper[0] + ' ↗';
    put('protocol', scene.protocol);
    const fixed = scene.knobs.map((k) => k[0] + ' ' + k[5] + ' ' + k[1]).slice(isContinuous() ? 0 : 1);
    put('method', plan() + ' ' + fixed.join(' · ') + '。每个条件 2 次，种子 1971。');
  }
}
list('mode').forEach((b) => (b.onclick = () => show(b.dataset.mode as Mode)));
list('open').forEach((b) => (b.onclick = () => show(b.dataset.open as Mode)));
function route() {
  const i = Math.max(
    0,
    scenes.findIndex((s) => s.id === location.hash.slice(1)),
  );
  settings.set(scene.id, values);
  scene = scenes[i];
  values = settings.get(scene.id) ?? defaults(scene);
  solo = -1;
  records = historyByScene.get(scene.id) ?? {};
  historyByScene.set(scene.id, records);
  source = records.real?.rows.length ? 'real' : records.demo ? 'demo' : 'real';
  repeats.replaceChildren(
    ...(isContinuous() ? [1, 2, 4] : scene.id === 'attention' ? [2, 4, 6, 10] : [1, 2, 4, 6, 10]).map(
      (n) => new Option(n + ' 次', String(n)),
    ),
  );
  repeats.value = isContinuous() ? '1' : '2';
  list('scene').forEach((a) => {
    if (a.dataset.scene === scene.id) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  list('reading').forEach((n) => (n.hidden = n.dataset.reading !== scene.id));
  put('index', String(i + 1).padStart(2, '0'));
  put('question', scene.question);
  show('explore');
}
window.addEventListener('hashchange', route);
route();
