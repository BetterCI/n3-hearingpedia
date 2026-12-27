import {
  type Lesson,
  type Session,
  type View,
  type Matrix,
  init,
  display,
  schedule,
  score,
  byVariant,
  records,
  encode,
  chartRows,
  peak,
  percent,
} from '../lib/research/common';
import { player } from './studio-audio';
import { element, plot, table } from './research-plot';

export function startLab(lessons: Lesson[]) {
  const $ = (id: string) => document.getElementById('rx-' + id)!;
  const btn = (id: string) => $(id) as HTMLButtonElement;
  const input = (id: string) => $(id) as HTMLInputElement;
  const block = (id: string) => document.getElementById('as-' + id)!;
  const all = (key: string) =>
    Array.from(document.querySelectorAll<HTMLButtonElement>('#research [data-' + key + ']'));
  const press = (b: HTMLElement, on: boolean) => b.setAttribute('aria-pressed', String(on));
  const room = document.getElementById('research')!.dataset.room!;
  const sound = player();
  type State = {
    p: number[];
    seed: number;
    baseline?: { p: number[]; seed: number; view: View };
    real?: Session;
    demo?: Session;
  };
  const states = lessons.map((l) => ({ p: init(l), seed: 2026 }) as State);
  let lesson: Lesson,
    state: State,
    current: View,
    index = 0,
    tab = 0,
    pane = 'explore',
    source: 'real' | 'demo' = 'real';
  let revision = 0,
    enabled = false,
    offset = 0,
    playing: HTMLButtonElement | undefined;
  function button(parent: HTMLElement, name: string, action: (b: HTMLButtonElement) => void) {
    const b = element(parent, 'button', name);
    b.onclick = () => action(b);
    return b;
  }
  function say(t: string) {
    $('message').hidden = !t;
    $('message').textContent = t;
  }
  function stop() {
    ++revision;
    enabled = false;
    sound.stop();
    if (playing) {
      playing.textContent = playing.dataset.label!;
      press(playing, false);
      playing = undefined;
    }
  }
  async function play(wave: Float32Array, done: (complete: boolean) => void) {
    const key = revision;
    try {
      const max = peak(wave);
      if (!max || !Number.isFinite(max)) throw Error('wave');
      // All behavioral probes have their own tapers. Use fixed gain across trials,
      // retaining a peak ceiling and separate normalization for model demos.
      const gain = lesson.task ? Math.min(0.045, 0.2 / max) : 0.16 / max;
      const started = await sound.play([wave], gain, (complete) => {
        if (key === revision) done(complete);
      }, undefined, !!lesson.task);
      if (!started && key === revision) done(false);
    } catch {
      if (key === revision) {
        done(false);
        say('播放失败，请检查浏览器声音权限或调整刺激后重试。');
      }
    }
  }
  function download(type: string, data: Matrix) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([encode(data)], { type: 'text/csv;charset=utf-8' }));
    a.download = room + '-' + lesson.id + '-' + type + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3500);
  }
  function describe(p: number[]) {
    return lesson.knobs.map((k, i) => k[0] + ' ' + display(k, p[i])).join(' · ');
  }
  function draw() {
    const c = current.charts[tab];
    $('figure').replaceChildren();
    plot($('figure'), c, true);
    $('plot-name').textContent = c.title;
    Array.from($('tabs').children).forEach((node, j) => press(node as HTMLElement, j === tab));
  }
  function refresh() {
    stop();
    say('');
    current = lesson.view(state.p, state.seed);
    if (tab >= current.charts.length) tab = 0;
    $('tabs').replaceChildren();
    if (current.charts.length > 1)
      current.charts.forEach((c, i) => {
        const b = button($('tabs'), '图 ' + (i + 1), () => {
          tab = i;
          draw();
        });
        b.title = c.title;
        b.setAttribute('aria-label', c.title);
      });
    draw();
    block('readings').textContent = current.readout;
    $('guide').textContent = lesson.guide;
    $('note').textContent = current.note;
    $('extra').replaceChildren();
    if (current.extra) table($('extra'), current.extra);
    $('audio').replaceChildren();
    $('audio').hidden = !Object.keys(current.sounds).length;
    for (const [name, wave] of Object.entries(current.sounds)) {
      const b = button($('audio'), '▶ ' + name, (node) => {
        const same = node === playing;
        stop();
        say('');
        if (same) return;
        playing = node;
        node.textContent = '■ 停止';
        press(node, true);
        play(wave, () => stop());
      });
      b.dataset.label = b.textContent!;
    }
    Array.from(block('presets').children).forEach((n, i) =>
      press(
        n as HTMLElement,
        lesson.presets[i][1].every((v, j) => v === state.p[j]),
      ),
    );
  }
  function controls() {
    block('knobs').replaceChildren();
    lesson.knobs.forEach((k, i) => {
      const label = element(block('knobs'), 'label'),
        line = element(label, 'span', k[0], 'as-line');
      if (k[6]) {
        const sel = element(line, 'select');
        k[6].forEach((v, j) => sel.add(new Option(v, String(j))));
        sel.value = String(state.p[i]);
        sel.setAttribute('aria-label', k[0]);
        sel.onchange = () => {
          state.p[i] = Number(sel.value);
          refresh();
        };
      } else {
        const out = element(line, 'output', display(k, state.p[i])),
          s = element(label, 'input');
        Object.assign(s, { type: 'range', min: k[1], max: k[2], step: k[3], value: state.p[i] });
        s.setAttribute('aria-label', k[0]);
        s.oninput = () => {
          state.p[i] = s.valueAsNumber;
          out.textContent = display(k, state.p[i]);
          refresh();
        };
      }
    });
    block('presets').replaceChildren();
    for (const [name, v] of lesson.presets)
      button(block('presets'), name, () => {
        state.p = v.slice();
        controls();
      });
    $('go').textContent = lesson.task ? '进入正式实验 →' : '保存条件 A，开始对照 →';
    refresh();
  }
  function compare() {
    const a = state.baseline;
    $('pair').replaceChildren();
    btn('swap').disabled = btn('both').disabled = !a;
    if (!a) return;
    element($('pair'), 'p', 'A · ' + describe(a.p));
    element($('pair'), 'p', 'B · ' + describe(state.p));
    const charts = element($('pair'), 'div', '', 'rx-charts');
    current.charts.forEach((c, j) => {
      const prev = a.view.charts[j];
      if (!prev) return;
      const same = c.x.length === prev.x.length && c.x.every((v, i) => v === prev.x[i]);
      if (same && c.lines.length === 1 && prev.lines.length === 1 && c.lines[0].name === prev.lines[0].name) {
        plot(charts, {
          ...c,
          bounds: undefined,
          lines: [
            { ...prev.lines[0], name: 'A' },
            { ...c.lines[0], name: 'B' },
          ],
        });
      } else {
        plot(charts, { ...prev, title: 'A · ' + prev.title });
        plot(charts, { ...c, title: 'B · ' + c.title });
      }
    });
    element($('pair'), 'p', 'A · ' + a.view.readout);
    element($('pair'), 'p', 'B · ' + current.readout);
  }
  function freeze() {
    state.baseline = { p: state.p.slice(), view: current, seed: state.seed };
    compare();
  }
  btn('freeze').onclick = freeze;
  btn('change').onclick = () => show('explore');
  btn('swap').onclick = () => {
    state.p = state.baseline!.p.slice();
    state.seed = state.baseline!.seed;
    show('explore');
  };
  btn('both').onclick = () => {
    const a = state.baseline!,
      data = chartRows(lesson, a.p, a.seed, a.view).map((r, i) => [i ? 'A' : 'condition', ...r]);
    download('AB', [
      ...data,
      ...chartRows(lesson, state.p, state.seed, current)
        .slice(1)
        .map((r) => ['B', ...r]),
    ]);
  };
  btn('go').onclick = () => {
    if (lesson.task) show('task');
    else {
      freeze();
      show('compare');
    }
  };
  btn('reset').onclick = () => {
    state.p = init(lesson);
    state.seed = 2026;
    tab = 0;
    controls();
  };
  btn('export').onclick = () => download('plots', chartRows(lesson, state.p, state.seed, current));
  function plan() {
    const sim = pane === 'simulate',
      task = lesson.task!,
      old = sim ? state.demo : state.real;
    const count = task.levels(state.p).length * Number(input('reps').value) * task.variants;
    $('kind').textContent = sim ? '模拟被试 · 教学数据' : '正式实验 · 随机呈现';
    $('plan').textContent = task.plan;
    $('fixed').textContent = '探索设置（实验变化项以方案为准） · ' + describe(state.p);
    $('detail').textContent = sim
      ? '由预设概率生成选择与反应时，和本人记录分开保存。仅用于数据分析练习。'
      : task.prompt + ' 听完后再作答，每次手动开始。';
    $('count').textContent = '共 ' + count + ' 次';
    $('warning').hidden = !old;
    $('resume').hidden = sim || !old || old.items.length === old.rows.length;
    if (old)
      $('warning').textContent =
        '上轮已完成 ' + old.rows.length + ' / ' + old.items.length + ' 次。重新开始会替换该组记录，可先导出。';
    $('start').textContent = sim ? '生成模拟数据' : old ? '重新开始' : '开始并播放';
  }
  input('reps').onchange = plan;
  btn('random').onclick = () => (input('seed').value = String(1 + Math.floor(Math.random() * 999999)));
  btn('adjust').onclick = () => show('explore');
  btn('start').onclick = () => {
    if (!input('seed').reportValidity()) return;
    source = pane === 'simulate' ? 'demo' : 'real';
    state[source] = schedule(
      lesson.task!,
      state.p,
      Number(input('reps').value),
      input('seed').valueAsNumber,
      source === 'demo',
    );
    if (source === 'demo') show('report');
    else begin();
  };
  function begin() {
    source = 'real';
    show('trial');
    trial();
  }
  btn('resume').onclick = begin;
  function locked(t: string, retry = false) {
    enabled = false;
    $('status').textContent = t;
    for (const b of $('answers').querySelectorAll('button')) b.disabled = true;
    $('next').hidden = false;
    $('next').textContent = retry ? '重播本次' : '播放下一次';
  }
  function trial() {
    stop();
    say('');
    const s = state.real!,
      task = lesson.task!,
      i = s.rows.length;
    $('progress').textContent = '第 ' + (i + 1) + ' / ' + s.items.length + ' 次';
    const bar = $('bar') as HTMLProgressElement;
    bar.max = s.items.length;
    bar.value = i;
    $('prompt').textContent = task.cue?.(s.items[i]) ?? task.prompt;
    $('answers').replaceChildren();
    task.labels.forEach((name, j) => button($('answers'), j + 1 + '　' + name, () => answer(j)));
    locked('正在播放，请听完再作答。');
    $('next').hidden = true;
    play(task.stimulus(s.params, s.items[i]), (complete) => {
      if (!complete || document.hidden) {
        locked('声音中断，本次未记分。', true);
        return;
      }
      $('status').textContent = '请选择你的回答。';
      for (const b of $('answers').querySelectorAll('button')) b.disabled = false;
      offset = performance.now();
      enabled = true;
    });
  }
  function answer(choice: number) {
    if (!enabled || pane !== 'trial' || document.hidden || !lesson.task?.labels[choice]) return;
    const s = state.real!,
      t = s.items[s.rows.length],
      ms = Math.max(0, Math.round(performance.now() - offset));
    s.rows.push({ ...t, choice, ms, key: lesson.task.correct(s.params, t) });
    enabled = false;
    if (s.rows.length === s.items.length) show('report');
    else {
      locked('已记录。准备好后播放下一次。');
      btn('next').focus({ preventScroll: true });
    }
  }
  btn('next').onclick = trial;
  btn('stop').onclick = () => show('report');
  document.addEventListener('keydown', (e) => {
    if (enabled && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && /^[1-9]$/.test(e.key))
      answer(Number(e.key) - 1);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && enabled) locked('已切离页面，本次作答未计入。', true);
  });
  function report() {
    const s = state[source],
      task = lesson.task!,
      host = $('results');
    all('sample').forEach((b) => press(b, b.dataset.sample === source));
    host.replaceChildren();
    btn('csv').disabled = !s?.rows.length;
    const heading = source === 'demo' ? '教学模拟数据' : '本人记录';
    $('summary').textContent =
      heading +
      (s?.rows.length ? ' · ' + s.rows.length + ' / ' + s.items.length + ' 次 · 种子 ' + s.seed : ' · 暂无作答。');
    if (!s?.rows.length) return;
    const stats = score(s),
      objective = s.rows[0].key !== null;
    const metric = objective ? '正确率' : task.labels[1] + '报告率';
    const charts = element(host, 'div', '', 'rx-charts');
    plot(charts, {
      title: metric + ' · %',
      axis: task.factor,
      x: stats.map((x) => x.x),
      lines: [{ name: metric, data: stats.map((r) => (r.n ? 100 * r.proportion! : NaN)) }],
      bounds: [0, 100],
      points: true,
    });
    plot(charts, {
      title: '反应时 · ms',
      axis: '试次',
      x: s.rows.map((_, i) => i + 1),
      lines: [{ name: '播放结束至作答', data: s.rows.map((r) => r.ms) }],
      points: true,
    });
    table(host, [
      [task.factor, '已答', metric, '平均反应时 ms'],
      ...stats.map((r) => [r.x, r.n, percent(r.proportion), r.mean ?? '—']),
    ]);
    if (task.variantLabels) {
      element(host, 'h3', '分条件' + metric);
      table(host, byVariant(task, s));
    }
    if (task.interpret) element(host, 'p', task.interpret(s, stats));
    element(
      host,
      'p',
      s.simulated
        ? '模拟报告只展示预设规则，不能据此推断听者表现。'
        : '只报告已完成试次的描述统计。反应时包含浏览器与操作延迟。',
    );
    const d = element(host, 'details');
    element(d, 'summary', '查看逐试次记录和设置');
    element(d, 'p', describe(s.params));
    table(d, [
      ['试次', task.factor, '变体', '回答', '匹配项', '反应时 ms'],
      ...s.rows.map((r, i) => [
        i + 1,
        r.level,
        r.variant,
        task.labels[r.choice],
        r.key === null ? '主观报告' : task.labels[r.key],
        r.ms,
      ]),
    ]);
  }
  btn('repeat').onclick = () => show(source === 'real' ? 'task' : 'simulate');
  btn('csv').onclick = () => download(source, records(lesson, state[source]!));
  all('sample').forEach(
    (b) =>
      (b.onclick = () => {
        source = b.dataset.sample as 'demo' | 'real';
        report();
      }),
  );
  function show(name: string) {
    stop();
    say('');
    pane = name;
    for (const id of ['explore', 'design', 'trial', 'report', 'compare', 'method'])
      $(id).hidden = id !== name && !(id === 'design' && ['task', 'simulate'].includes(name));
    all('pane').forEach((b) => {
      const k = b.dataset.pane!;
      b.hidden = k === 'compare' ? !!lesson.task : ['task', 'simulate', 'report'].includes(k) && !lesson.task;
      press(b, k === (pane === 'trial' ? 'task' : pane));
    });
    if (name === 'explore') controls();
    if (name === 'task' || name === 'simulate') plan();
    if (name === 'report') report();
    if (name === 'compare') compare();
    if (name === 'method')
      all('method').forEach((n) => {
        n.hidden = n.dataset.method !== lesson.id;
        if (!n.hidden) n.querySelector('[data-explanation]')!.textContent = current.note;
      });
    const nav = document.querySelector('.research .as-modes')!;
    if (nav.getBoundingClientRect().top < 68) nav.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  all('pane').forEach((b) => (b.onclick = () => show(b.dataset.pane!)));
  function route() {
    index = Math.max(
      0,
      lessons.findIndex((l) => l.id === location.hash.slice(1)),
    );
    lesson = lessons[index];
    input('reps').value = String(lesson.task?.defaultReps ?? 1);
    state = states[index];
    tab = 0;
    source = state.real ? 'real' : state.demo ? 'demo' : 'real';
    all('section').forEach((a) => {
      if (a.dataset.section === lesson.id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    $('question').textContent = lesson.question;
    block('index').textContent = String(index + 1).padStart(2, '0');
    show('explore');
  }
  window.addEventListener('hashchange', route);
  route();
}
