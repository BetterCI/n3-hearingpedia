import {
  bands,
  levels,
  exercises,
  neutral,
  tolerance,
  mapping,
  score,
  exportCSV,
  toneBands,
  reference,
  pressure,
  firstMinimumMM,
  firstMinimumHz,
  conversion,
  type Adjustment,
} from '../lib/real-ear';
import { createChart, gold, mint, violet, blue, type Trace } from './real-ear-plot';

const signed = (n: number) => (n > 0 ? '+' + n : String(n));
const hz = (f: number) => f.toLocaleString('en-US') + ' Hz';
const short = (f: number) => (f >= 1000 ? f / 1000 + 'k' : String(f));
const range = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i));
const byId = (id: string) => document.getElementById(id)!;
const input = (id: string) => byId(id) as HTMLInputElement;
const button = (id: string) => byId(id) as HTMLButtonElement;
const value = (id: string) => input(id).valueAsNumber;
function print(id: string, text: string) {
  byId(id).textContent = text;
}
function display(id: string, v: string) {
  document.querySelector('output[for="' + id + '"]')!.textContent = v;
  input(id).setAttribute('aria-valuetext', v);
}
function set(id: string, v: number) {
  input(id).value = String(v);
}
function each(attr: string, fn: (el: HTMLButtonElement, key: string) => void) {
  document
    .querySelectorAll<HTMLButtonElement>('#rem [data-' + attr + ']')
    .forEach((b) => fn(b, b.dataset[attr]!));
}
function activate(attr: string, v: string | number) {
  each(attr, (b, key) => b.setAttribute('aria-pressed', String(String(v) === key)));
}
function controls(group: string, change: (val: string) => void) {
  each(group, (b, key) => (b.onclick = () => change(key)));
}
function newAttempt() {
  return {
    settings: neutral(),
    row: 0,
    col: 4,
    history: [] as { row: number; col: number; before: Adjustment }[],
  };
}
export function initRealEar() {
  const render = createChart(document.querySelector<SVGSVGElement>('#rem-plot')!);
  const attempts = exercises.map(newAttempt);
  let exercise = 0,
    tone = 3,
    showGain = false,
    alongTube = false,
    view = 'speech';
  const attempt = () => attempts[exercise];
  const locate = (row: number, col: number) => {
    Object.assign(attempt(), { row, col });
    speech();
  };
  function remember() {
    const { row, col, settings, history } = attempt();
    history.push({ row, col, before: { ...settings[col] } });
    if (history.length > 100) history.shift();
  }
  function speech() {
    const { settings, row, col, history } = attempt();
    const matrix = mapping(exercise, settings);
    const measure = score(matrix),
      line = matrix[row],
      v = line[col];
    const { hits, total, rms, mean, worst } = measure;
    const gain = settings[col].gain,
      balance = settings[col].balance;
    activate('level', row);
    activate('hz', col);
    print('goal', exercises[exercise].description);
    print('frequency', hz(v.hz));
    print('difference', '当前偏差 ' + signed(v.error) + ' dB');
    byId('difference').className = 'chip ' + state(v.error);
    set('offset', gain);
    display('offset', signed(gain) + ' dB');
    set('balance', balance);
    display('balance', signed(balance) + ' dB');
    button('undo').disabled = !history.length;
    button('clear-band').disabled = !gain && !balance;
    button('next').disabled = hits === total;
    const errors = matrix.map((points) => points[col].error);
    const soft = errors[0],
      loud = errors[2];
    let note = '';
    if (hits === total) note = '全部 18 个点已进入练习范围。可以导出记录，或选择下一题。';
    else if (errors.every((e) => Math.abs(e) <= tolerance))
      note = '这个频带的三种声级均已达标。定位最大偏差，继续检查其他频带。';
    else if (Math.abs(errors[1]) > tolerance)
      note =
        '普通声' +
        (errors[1] < 0 ? '偏低' : '偏高') +
        '，先将整带' +
        (errors[1] < 0 ? '上移' : '下移') +
        '，再检查轻声和强声。';
    else if (Math.abs(soft - loud) > 2 * tolerance)
      note = '轻声和强声相差较大。试着' + (soft < loud ? '缩小' : '拉大') + '输出差距，观察普通声是否改变。';
    else
      note =
        '观察三种声级的共同偏差，尝试将整带' +
        (Math.max(...errors) > tolerance ? '下移' : '上移') +
        ' 1 dB。';
    print('feedback', note);
    const series: Trace[] = [
      {
        name: '目标 ±' + tolerance + ' dB',
        color: gold,
        values: line.map((p) => p.target),
        dash: '7 5',
        shade: tolerance,
      },
    ];
    if (input('threshold').checked)
      series.push({ name: '转换后听阈', color: violet, values: line.map((p) => p.threshold), dash: '2 5' });
    if (input('original').checked)
      series.push({ name: '调整前', color: blue, values: line.map((p) => p.original), dash: '9 3 2 3' });
    series.push({ name: '模拟 REAR', color: mint, values: line.map((p) => p.response) });
    render({
      title: '真耳助听响应',
      note: '总输入 ' + v.level + ' dB SPL · 点击曲线选频带',
      unit: '频带声级 / dB SPL',
      xLabel: '频率 / Hz',
      x: bands,
      log: true,
      format: short,
      selected: col,
      y: [20, 30, 40, 50, 60, 70, 80, 90, 100],
      series,
      stats: [
        ['频带输入', v.input + ' dB SPL'],
        ['目标', v.target + ' dB SPL', gold],
        ['模拟响应', v.response + ' dB SPL', mint],
        ['目标偏差', signed(v.error) + ' dB'],
      ],
      choose: (i) => locate(row, i),
    });
    print('hits', hits + ' / ' + total);
    print('rms', rms.toFixed(2) + ' dB');
    print('mean', signed(+mean.toFixed(2)) + ' dB');
    each('cell', (b, key) => {
      const [r, c] = key.split('-').map(Number),
        p = matrix[r][c];
      b.textContent = signed(p.error);
      b.className = state(p.error);
      b.setAttribute('aria-pressed', String(r === row && c === col));
      b.setAttribute('aria-label', `${p.level} dB SPL，${p.hz} Hz，偏差 ${signed(p.error)} dB`);
      b.title = `目标 ${p.target}，模拟响应 ${p.response} dB SPL`;
    });
    button('next').onclick = () => locate(levels.indexOf(worst.level), bands.indexOf(worst.hz));
  }
  function state(error: number) {
    return Math.abs(error) <= tolerance ? 'ok' : error < 0 ? 'under' : 'over';
  }
  controls('cell', (key) => {
    const [row, col] = key.split('-').map(Number);
    locate(row, col);
    byId('rem').querySelector('.station')!.scrollIntoView({ block: 'nearest' });
  });
  controls('level', (k) => locate(+k, attempt().col));
  controls('hz', (k) => locate(attempt().row, +k));
  input('exercise').onchange = () => {
    exercise = Number(input('exercise').value);
    speech();
  };
  for (const id of ['original', 'threshold']) input(id).onchange = speech;
  for (const [id, key] of [
    ['offset', 'gain'],
    ['balance', 'balance'],
  ] as const) {
    const slider = input(id);
    let dragging = false;
    slider.oninput = () => {
      if (!dragging) remember();
      dragging = true;
      const { settings, col } = attempt();
      settings[col][key] = slider.valueAsNumber;
      speech();
    };
    slider.onchange = slider.onblur = () => {
      dragging = false;
    };
  }
  button('clear-band').onclick = () => {
    remember();
    const { settings, col } = attempt();
    settings[col] = { gain: 0, balance: 0 };
    speech();
  };
  button('undo').onclick = () => {
    const state = attempt(),
      item = state.history.pop();
    if (!item) return;
    state.settings[item.col] = item.before;
    locate(item.row, item.col);
  };
  button('export').onclick = () => {
    const csv = exportCSV(mapping(exercise, attempt().settings), exercise);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'hearingpedia-rem-' + (exercise + 1) + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 15000);
  };

  function gains() {
    const level = value('input-level'),
      delta = value('device');
    const points = reference(level, delta),
      v = points[tone];
    display('input-level', level + ' dB SPL');
    display('device', signed(delta) + ' dB');
    activate('tone', tone);
    activate('plot', showGain ? 'gain' : 'response');
    const series: Trace[] = showGain
      ? [
          { name: '未助听 REUG', color: blue, values: points.map((p) => p.reug) },
          { name: '助听 REAG', color: mint, values: points.map((p) => p.reag) },
          { name: '插入 REIG', color: gold, values: points.map((p) => p.reig), dash: '6 4' },
        ]
      : [
          { name: '参考输入', color: gold, values: points.map(() => level), dash: '6 4' },
          { name: '未助听 REUR', color: blue, values: points.map((p) => p.reur) },
          { name: '助听 REAR', color: mint, values: points.map((p) => p.rear) },
        ];
    render({
      title: showGain ? '增益的不同参照' : '未助听与助听响应',
      note: '逐频纯音 · 点击曲线选择频率',
      unit: showGain ? '增益 / dB' : '声压级 / dB SPL',
      xLabel: '频率 / Hz',
      x: toneBands,
      format: short,
      log: true,
      selected: tone,
      y: showGain ? [-10, 0, 10, 20, 30, 40] : [40, 50, 60, 70, 80, 90, 100, 110, 120],
      series,
      stats: [
        ['当前频率', hz(v.hz)],
        ['REUR', v.reur + ' dB SPL', blue],
        ['REAR', v.rear + ' dB SPL', mint],
        ['REIG', v.reig + ' dB', gold],
      ],
      choose: (i) => {
        tone = i;
        gains();
      },
    });
    print(
      'gain-math',
      `REUG　${v.reur} − ${level} = ${v.reug} dB\nREAG　${v.rear} − ${level} = ${v.reag} dB\nREIG　 ${v.reag} − ${v.reug} = ${v.reig} dB`,
    );
  }
  controls('plot', (id) => {
    showGain = id === 'gain';
    gains();
  });
  controls('tone', (i) => {
    tone = +i;
    gains();
  });

  function probe() {
    const f = value('probe-freq'),
      d = value('distance'),
      r = value('reflection');
    display('distance', d.toFixed(1) + ' mm');
    display('probe-freq', hz(f));
    display('reflection', r.toFixed(2));
    activate('axis', alongTube ? 'mm' : 'hz');
    const x = alongTube ? range(301, (i) => i / 10) : range(191, (i) => 500 + 50 * i);
    const values = x.map((v) => (alongTube ? pressure(f, v, r) : pressure(v, d, r)));
    const min = alongTube ? firstMinimumMM(f) : firstMinimumHz(d);
    const where = alongTube ? min.toFixed(1) + ' mm' : hz(Math.round(min));
    const text = !r
      ? '没有反射，模型各处的相对声压均为 0 dB。'
      : !alongTube && !d
        ? '在负载处取样，相对声压为 0 dB。'
        : '第一个低谷位于约 ' +
          where +
          '。' +
          (min > x[x.length - 1] ? '该点超出当前横轴范围。' : '拖动滑块，比较低谷的位置和深度。');
    print('notch', text);
    render({
      title: '取样位置与声压',
      unit: '相对负载处 / dB',
      xLabel: alongTube ? '距离 / mm' : '频率 / Hz',
      x,
      labels: alongTube ? [0, 5, 10, 15, 20, 25, 30] : [500, 2000, 4000, 6000, 8000, 10000],
      format: short,
      y: r > 0.81 ? [-36, -30, -24, -18, -12, -6, 0] : [-24, -20, -16, -12, -8, -4, 0],
      selected: alongTube ? Math.round(d * 10) : (f - 500) / 50,
      series: [
        { name: alongTube ? '固定频率 ' + hz(f) : '固定距离 ' + d.toFixed(1) + ' mm', color: mint, values },
      ],
      note: '点击曲线读取局部声压 · 一维无损模型，声速 343 m/s',
      stats: [
        ['频率', hz(f)],
        ['距负载', d.toFixed(1) + ' mm'],
        ['反射系数', r.toFixed(2)],
        ['相对声压', pressure(f, d, r).toFixed(1) + ' dB', mint],
      ],
      choose: (i) => {
        set(alongTube ? 'distance' : 'probe-freq', x[i]);
        probe();
      },
    });
  }
  controls('axis', (id) => {
    alongTube = id === 'mm';
    probe();
  });

  function recd() {
    const c = value('coupler'),
      target = value('ear-target'),
      p = value('recd-p'),
      q = value('recd-q');
    const P = conversion(c, target, p),
      Q = conversion(c, target, q);
    display('coupler', c + ' dB SPL');
    display('ear-target', target + ' dB SPL');
    display('recd-p', signed(p) + ' dB');
    display('recd-q', signed(q) + ' dB');
    const x = range(26, (i) => i - 5);
    render({
      title: 'RECD 与换算方向',
      unit: '声压级 / dB SPL',
      xLabel: 'RECD / dB',
      x,
      labels: [-5, 0, 5, 10, 15, 20],
      selected: p + 5,
      second: q + 5,
      y: [30, 40, 50, 60, 70, 80, 90, 100, 110, 120],
      series: [
        { name: '耳内估计 = 读数 + RECD', color: mint, values: x.map((v) => conversion(c, target, v).ear) },
        {
          name: '腔内目标 = 目标 − RECD',
          color: gold,
          values: x.map((v) => conversion(c, target, v).couplerTarget),
          dash: '6 4',
        },
      ],
      note: 'P、Q 标记各自的 RECD。两条曲线分别表示正向估算和反向换算。',
      stats: [
        ['P 耳内估计', P.ear + ' dB SPL', mint],
        ['Q 耳内估计', Q.ear + ' dB SPL', mint],
        ['P 腔内目标', P.couplerTarget + ' dB SPL', gold],
        ['Q 腔内目标', Q.couplerTarget + ' dB SPL', gold],
      ],
    });
  }
  const pages = { speech, gains, probe, recd };
  function show() {
    const key = location.hash.slice(1);
    view = Object.hasOwn(pages, key) ? key : 'speech';
    each('page', (link, k) => {
      if (k === view) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    each('show', (panel, k) => (panel.hidden = k !== view));
    pages[view as keyof typeof pages]();
  }
  for (const id of [
    'input-level',
    'device',
    'probe-freq',
    'distance',
    'reflection',
    'coupler',
    'ear-target',
    'recd-p',
    'recd-q',
  ]) {
    input(id).oninput = () => pages[view as keyof typeof pages]();
  }
  controls('reset', () => {
    if (view === 'speech') {
      attempts[exercise] = newAttempt();
      input('threshold').checked = true;
      input('original').checked = false;
    } else {
      if (view === 'gains') {
        tone = 3;
        showGain = false;
      }
      if (view === 'probe') alongTube = false;
      document
        .querySelectorAll<HTMLInputElement>('#rem .settings [data-show="' + view + '"] input')
        .forEach((el) => (el.value = el.defaultValue));
    }
    show();
  });
  window.addEventListener('hashchange', show);
  show();
}
