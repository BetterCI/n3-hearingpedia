import {
  ears,
  examples,
  encodeCurve,
  pressures,
  admittance,
  measures,
  sweepCSV,
  routes,
  frequencies,
  patterns,
  trial,
  time,
  waveform,
  criterion,
  result,
  advice,
  reflexCSV,
  completeSeries,
  low,
  high,
  step,
  spectrum,
  absorb,
  resonance,
  stiffness,
  quizOrder,
  type Trial,
  type Curve,
} from '../lib/immittance';
import { createChart, gold, mint, blue, violet, type Trace } from './real-ear-plot';
import { pressureMap } from './immittance-map';

const coral = '#ff999d',
  earColors = [coral, blue];
const el = (id: string) => document.getElementById(id)!;
const input = (id: string) => el(id) as HTMLInputElement;
const select = (id: string) => el(id) as HTMLSelectElement;
const button = (id: string) => el(id) as HTMLButtonElement;
const num = (id: string) => input(id).valueAsNumber;
const text = (id: string, v: string) => (el(id).textContent = v);
const hz = (f: number) => Math.round(f).toLocaleString('en-US') + ' Hz';
const display = (id: string, v: string) => {
  document.querySelector('output[for="' + id + '"]')!.textContent = v;
  input(id).setAttribute('aria-valuetext', v);
};
function each(attr: string, fn: (node: HTMLElement, key: string) => void) {
  document
    .querySelectorAll<HTMLElement>('#imm [data-' + attr + ']')
    .forEach((node) => fn(node, node.dataset[attr]!));
}
const click = (attr: string, fn: (v: string) => void) => each(attr, (b, k) => (b.onclick = () => fn(k)));
const press = (attr: string, v: number | string) =>
  each(attr, (b, k) => b.setAttribute('aria-pressed', String(k === String(v))));
function download(name: string, csv: string) {
  const link = document.createElement('a');
  link.download = 'hearingpedia-' + name + '.csv';
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 15000);
}
function stats(c: Curve, valid: boolean): [string, string, string?][] {
  const m = measures(c);
  return [
    ['耳道容积 ECV', valid ? m.volume.toFixed(2) + ' mL' : '—'],
    ['峰压 TPP', valid && m.peak !== null ? m.peak + ' daPa' : '—'],
    ['静态声顺 Ytm', valid && m.compliance !== null ? m.compliance.toFixed(2) + ' mmho' : '—', mint],
    ['半高宽 TW', valid && m.width !== null ? m.width.toFixed(1) + ' daPa' : '—', gold],
  ];
}
type Settings = { curve: Curve; seal: string };
function initial(i: number): Settings {
  return { curve: { ...examples[i] }, seal: 'sealed' };
}
const sliders = ['volume', 'peak', 'height', 'sigma'] as const;
function typeOf(state: Settings, i: number) {
  if (state.seal !== 'sealed') return '无效';
  return sliders.every((k) => state.curve[k] === examples[i][k]) ? examples[i].shape + ' 型' : '自定义';
}
export function initImmittance() {
  const render = createChart(document.querySelector<SVGSVGElement>('#rem-plot')!);
  const states = examples.map((_, i) => initial(i));
  let view = 'tymp',
    pair = 0,
    ear = 0,
    compensated = false,
    cursor = 80;
  let scanner = 0,
    sweeping = false;
  const current = () => pair * 2 + ear;
  function stop() {
    cancelAnimationFrame(scanner);
    sweeping = false;
  }
  function drawTymp(blind = false) {
    const index = blind ? order[round] : current(),
      s = blind ? initial(index) : states[index];
    const c = s.curve,
      raw = blind || !compensated;
    const other = states[pair * 2 + 1 - ear];
    const valid = s.seal === 'sealed';
    const overlay = !blind && valid && input('compare').checked && other.seal === 'sealed';
    const cursorIndex = blind ? 80 : cursor;
    const color = blind ? mint : earColors[ear];
    const series: Trace[] = [];
    const values = (curve: Curve) => pressures.map((q) => admittance(curve, q, !raw));
    if (overlay)
      series.push({
        name: ears[1 - ear],
        color: earColors[1 - ear],
        values: values(other.curve),
        dash: '6 4',
      });
    if (valid)
      series.push({
        name: blind ? '待判读曲线' : ears[ear],
        color,
        values: values(c),
        startAt: sweeping ? cursor : 0,
      });
    const base = raw ? c.volume : 0;
    const top = Math.max(base + c.height, overlay ? other.curve.height + (raw ? other.curve.volume : 0) : 0);
    const gap = top <= 2.4 ? 0.5 : top <= 4.8 ? 1 : 1.5;
    const guides = [];
    if (valid && !blind && !sweeping) {
      if (raw) guides.push({ x1: -400, x2: 200, y1: base, y2: base, color: color + '92' });
      const w = measures(c).width;
      if (w && input('width').checked) {
        const half = base + c.height / 2;
        guides.push({
          x1: c.peak - w / 2,
          x2: c.peak + w / 2,
          y1: half,
          y2: half,
          color: gold,
          caption: 'TW',
        });
      }
    }
    const q = pressures[cursorIndex];
    let note = `${q} daPa　${admittance(c, q, !raw).toFixed(2)} mmho`;
    if (!valid) note = '当前探头状态无效，无法获取可靠曲线';
    else if (sweeping) note = '扫压中　' + note;
    else if (blind) note = '横轴为耳道静压，纵轴为未补偿的导纳';
    render({
      title: blind ? '识别鼓室图' : '226 Hz 鼓室图',
      note,
      unit: (raw ? '原始' : '补偿') + '导纳 / mmho',
      xLabel: '静压 / daPa',
      x: pressures,
      labels: [-400, -300, -200, -100, 0, 100, 200],
      selected: cursorIndex,
      y: Array.from({ length: 6 }, (_, i) => gap * i),
      series,
      guides,
      stats: stats(c, valid && !sweeping),
      choose:
        blind || sweeping || !valid
          ? undefined
          : (i) => {
              cursor = i;
              drawTymp();
            },
    });
  }
  function tymp() {
    const i = current(),
      s = states[i],
      c = s.curve,
      ex = examples[i],
      valid = s.seal === 'sealed';
    const label = typeOf(s, i);
    press('ear', ear);
    press('adjust', Number(compensated));
    press('record', ear);
    select('seal').value = s.seal;
    text('shape', sweeping ? '扫压中' : label);
    const error =
      s.seal === 'leak'
        ? '漏气，无法维持压力。请把探头状态切回密闭良好。'
        : '探头通道堵塞，本次记录无效。请恢复密闭良好后重测。';
    const message = !valid
      ? error
      : sweeping
        ? '从 +200 向 −400 daPa 扫描。结束后读取峰压和半高宽。'
        : label !== '自定义'
          ? ex.detail + ' ' + ex.check
          : !c.height
            ? '无明确峰，保留等效耳道容积，其余指标无法确定。'
            : '已调整当前耳。切换原始导纳和补偿后，比较基线与峰位。';
    text('tymp-note', message);
    for (const id of sliders) {
      input(id).value = String(c[id]);
      input(id).disabled = sweeping || !valid || (!c.height && (id === 'peak' || id === 'sigma'));
      display(
        id,
        id === 'volume'
          ? c.volume.toFixed(2) + ' mL'
          : id === 'height'
            ? c.height.toFixed(2) + ' mmho'
            : c.height
              ? c[id] + ' daPa'
              : '—',
      );
    }
    text('scan', sweeping ? '结束扫压' : '模拟扫压');
    button('scan').disabled = !valid;
    button('tymp-csv').disabled = !valid || sweeping;
    const link = el('to-oae') as HTMLAnchorElement;
    link.hidden = !valid || sweeping;
    if (!link.hidden) {
      link.search = '?tymp=' + encodeCurve(ear, c);
      link.textContent = '带着' + ears[ear] + '鼓室图练习 OAE ↗';
    }
    input('compare').disabled = !valid || states[pair * 2 + 1 - ear].seal !== 'sealed';
    input('width').disabled = !valid || !c.height || sweeping;
    document.querySelectorAll<HTMLTableRowElement>('#imm .pair-table tbody tr').forEach((tr, j) => {
      const k = pair * 2 + j,
        state = states[k],
        m = measures(state.curve);
      const data =
        state.seal !== 'sealed' || (sweeping && j === ear)
          ? ['—', '—', '—', '—']
          : [m.volume.toFixed(2), m.peak ?? '—', m.compliance?.toFixed(2) ?? '—', m.width?.toFixed(1) ?? '—'];
      tr.classList.toggle('selected', j === ear);
      const cells = [sweeping && j === ear ? '扫压中' : typeOf(state, k), ...data];
      tr.querySelectorAll('td').forEach((td, k) => (td.textContent = String(cells[k])));
    });
    text(
      'calc',
      !valid
        ? '无效记录不参与双耳比较。'
        : sweeping
          ? '正在模拟扫压…'
          : !c.height
            ? '平坦图中没有可靠的峰压。请结合耳道容积，核对测量质量。'
            : `${ears[ear]}　原始峰值 ${(c.volume + c.height).toFixed(2)} − 耳道贡献 ${c.volume.toFixed(2)} = 补偿峰高 ${c.height.toFixed(2)} mmho。` +
              (input('width').checked ? '黄色标线表示半高宽。' : ''),
    );
    drawTymp();
  }
  function chooseEar(next: number) {
    stop();
    ear = next;
    cursor = pressures.indexOf(states[current()].curve.peak);
    tymp();
  }
  select('pair').onchange = () => {
    pair = +select('pair').value;
    chooseEar(0);
  };
  click('ear', (k) => chooseEar(+k));
  click('record', (k) => {
    chooseEar(+k);
    el('tymp').scrollIntoView({ block: 'start' });
  });
  click('adjust', (k) => {
    compensated = k === '1';
    tymp();
  });
  input('compare').onchange = input('width').onchange = tymp;
  select('seal').onchange = () => {
    stop();
    states[current()].seal = select('seal').value;
    tymp();
  };
  for (const k of sliders)
    input(k).oninput = () => {
      states[current()].curve[k] = num(k);
      if (k === 'peak') cursor = pressures.indexOf(num(k));
      tymp();
    };
  button('default-ear').onclick = () => {
    states[current()] = initial(current());
    compensated = false;
    input('compare').checked = input('width').checked = true;
    chooseEar(ear);
  };
  button('scan').onclick = () => {
    if (sweeping || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      chooseEar(ear);
      return;
    }
    const start = performance.now();
    sweeping = true;
    cursor = pressures.length - 1;
    tymp();
    function frame(now: number) {
      if (!sweeping) return;
      const i = pressures.length - 1 - Math.floor(Math.max(0, now - start) / 20);
      if (i < 0) {
        chooseEar(ear);
        return;
      }
      if (i !== cursor) {
        cursor = i;
        drawTymp();
      }
      scanner = requestAnimationFrame(frame);
    }
    scanner = requestAnimationFrame(frame);
  };
  button('tymp-csv').onclick = () =>
    download('tymp-' + (ear ? 'L' : 'R'), sweepCSV(states[current()].curve, ear, pair));

  const logs = patterns.map(() =>
    Array.from({ length: routes.length * frequencies.length }, (): Trial[] => []),
  );
  let pattern = 0,
    route = 0,
    freq = 1;
  const slot = () => route * frequencies.length + freq;
  const trials = () => logs[pattern][slot()];
  function reflex() {
    const { stim, probe } = routes[route],
      history = trials(),
      last = history.at(-1),
      previous = history.at(-2);
    const level = num('level'),
      status = result(history);
    select('stim').value = String(stim);
    select('probe-ear').value = String(probe);
    text('side', stim === probe ? '同侧' : '对侧');
    press('freq', freq);
    press('route', slot());
    display('level', level + ' dB HL');
    button('quieter').disabled = level <= low;
    button('louder').disabled = level >= high;
    button('reflex-demo').disabled = status.status !== 'open';
    button('clear-reflex').disabled = !last;
    button('reflex-csv').disabled = !logs[pattern].some((list) => list.length);
    text('reflex-note', advice(history));
    each('route', (node, key) => {
      const arm = routes[Math.floor(+key / 3)],
        list = logs[pattern][+key],
        out = result(list);
      node.textContent =
        out.status === 'threshold'
          ? String(out.level)
          : out.status === 'absent'
            ? 'NR'
            : list.length
              ? list.length + ' 次'
              : '—';
      node.className = out.status === 'threshold' ? 'ok' : out.status === 'absent' ? 'over' : '';
      node.setAttribute(
        'aria-label',
        `激发${ears[arm.stim]}，探测${ears[arm.probe]}，${frequencies[+key % 3]} Hz，${node.textContent}`,
      );
    });
    text(
      'trial-log',
      history.length
        ? '本项历次结果　' + history.map((v) => v.level + (v.detected ? ' 检出' : ' 未检出')).join('　·　')
        : '本项暂未激发',
    );
    const series: Trace[] = [
      { name: '判据 −0.020 mmho', color: gold, dash: '5 4', values: time.map(() => -criterion) },
    ];
    if (previous)
      series.push({
        name: `上次 ${previous.level} dB HL`,
        color: violet,
        dash: '5 3',
        values: waveform(previous, history.length - 1),
      });
    if (last)
      series.push({ name: `本次 ${last.level} dB HL`, color: mint, values: waveform(last, history.length) });
    else series.push({ name: '零基线', color: blue, values: time.map(() => 0) });
    render({
      title: '声反射时程',
      note: `激发${ears[stim]} → 探测${ears[probe]}　·　阴影为模拟激发时段`,
      unit: '导纳变化 / mmho',
      xLabel: '时间 / ms',
      x: time,
      labels: [0, 300, 600, 900, 1200, 1500],
      y: [-0.1, -0.08, -0.06, -0.04, -0.02, 0, 0.02],
      series,
      selected: 90,
      window: [300, 1000],
      stats: [
        ['激发频率', hz(frequencies[freq])],
        ['本次声级', last ? last.level + ' dB HL' : '—'],
        ['变化幅度', last ? last.change.toFixed(3) + ' mmho' : '—', mint],
        ['本次结果', last ? (last.detected ? '检出' : '未检出') : '待激发', gold],
      ],
    });
  }
  function pickRoute() {
    route = routes.findIndex(
      (p) => p.stim === +select('stim').value && p.probe === +select('probe-ear').value,
    );
    reflex();
  }
  select('pattern').onchange = () => {
    pattern = +select('pattern').value;
    reflex();
  };
  select('stim').onchange = select('probe-ear').onchange = pickRoute;
  click('freq', (k) => {
    freq = +k;
    reflex();
  });
  click('route', (k) => {
    route = Math.floor(+k / 3);
    freq = +k % 3;
    reflex();
    el('reflex').scrollIntoView({ block: 'start' });
  });
  input('level').oninput = reflex;
  for (const [id, amount] of [
    ['quieter', -step],
    ['louder', step],
  ] as const)
    button(id).onclick = () => {
      input('level').value = String(num('level') + amount);
      reflex();
    };
  button('present').onclick = () => {
    trials().push(trial(pattern, route, freq, num('level')));
    reflex();
  };
  button('clear-reflex').onclick = () => {
    trials().length = 0;
    reflex();
  };
  button('reflex-demo').onclick = () => {
    completeSeries(trials(), pattern, route, freq);
    input('level').value = String(trials().at(-1)!.level);
    reflex();
  };
  button('reflex-csv').onclick = () => download('reflex-' + (pattern + 1), reflexCSV(logs[pattern], pattern));

  const heat = pressureMap(document.querySelector<HTMLCanvasElement>('#heat')!, (q, index) => {
    input('pressure').value = String(q);
    input('bin').value = String(index);
    wideband();
  });
  function wideband() {
    const mid = num('middle'),
      q = num('pressure'),
      i = num('bin'),
      f = spectrum[i];
    display('middle', mid + ' daPa');
    display('pressure', q + ' daPa');
    display('bin', hz(f));
    heat(mid, q, i);
    const reference = spectrum.map((v) => absorb(v, 0, mid));
    const chosen = spectrum.map((v) => absorb(v, q, mid));
    text(
      'wide-note',
      `压差 ${q - mid} daPa，模型刚度为基准的 ${stiffness(q, mid).toFixed(3)} 倍。共振频率从环境压力下的 ${hz(resonance(0, mid))} 变为 ${hz(resonance(q, mid))}。`,
    );
    render({
      title: '压力与频率',
      note: q === 0 ? '所选压力与环境压力相同，两条曲线重合。' : '点击曲线查看该频率的吸收率。',
      unit: '吸收率',
      xLabel: '频率 / Hz',
      x: spectrum,
      labels: [250, 500, 1000, 2000, 4000, 8000],
      format: (v) => (v >= 1000 ? v / 1000 + 'k' : String(v)),
      y: [0, 0.2, 0.4, 0.6, 0.8, 1],
      log: true,
      selected: i,
      series: [
        { name: '环境压力 0 daPa', values: reference, color: gold, dash: '6 4' },
        { name: `所选 ${q} daPa`, values: chosen, color: mint },
      ],
      stats: [
        ['频率', hz(f)],
        ['环境压力下', reference[i].toFixed(3), gold],
        ['所选压力下', chosen[i].toFixed(3), mint],
        ['共振频率', hz(resonance(q, mid))],
      ],
      choose: (k) => {
        input('bin').value = String(k);
        wideband();
      },
    });
  }
  for (const id of ['middle', 'pressure', 'bin']) input(id).oninput = wideband;
  button('ambient').onclick = () => {
    input('pressure').value = '0';
    wideband();
  };
  button('equalize').onclick = () => {
    input('pressure').value = input('middle').value;
    wideband();
  };
  button('wide-reset').onclick = () => {
    for (const id of ['middle', 'pressure', 'bin']) input(id).value = input(id).defaultValue;
    wideband();
  };

  let order = quizOrder(),
    round = 0,
    selected = '',
    reason = -1;
  const responses: boolean[] = [];
  function quiz() {
    drawTymp(true);
    const index = order[round],
      ex = examples[index];
    const needsReason = selected === 'B' && ex.shape === 'B';
    const waiting = needsReason && reason < 0;
    const answered = !!selected && !waiting;
    const correctReason = index === 6 ? 0 : index === 4 ? 1 : 2;
    const complete = round === order.length - 1 && answered;
    if (answered) responses[round] = ex.shape === selected && (selected !== 'B' || reason === correctReason);
    text('round', `第 ${round + 1} / ${order.length} 题`);
    text('score', `答对 ${responses.filter(Boolean).length} 题`);
    el('reason').hidden = !needsReason;
    press('answer', selected);
    press('reason', reason);
    each('answer', (node, key) => {
      (node as HTMLButtonElement).disabled = !!selected;
      node.classList.toggle('correct', answered && key === ex.shape);
    });
    each('reason', (node, key) => {
      (node as HTMLButtonElement).disabled = answered;
      node.classList.toggle('correct', answered && ex.shape === 'B' && +key === correctReason);
    });
    button('advance').disabled = !answered;
    text('advance', complete ? '再练一轮' : '下一题');
    text(
      'explain',
      answered
        ? (responses[round] ? '正确。' : '本题为 ' + ex.shape + ' 型。') + ex.detail + ex.check
        : waiting
          ? '再根据容积选择需要核对的线索。'
          : '先找有没有明确峰，再比较峰位和峰高。',
    );
    el('review').hidden = !complete;
    if (complete) {
      el('review-list').replaceChildren(
        ...order.map((n, i) => {
          const item = document.createElement('li');
          item.textContent =
            (responses[i] ? '答对' : '需复习') + '　' + examples[n].shape + ' 型　' + examples[n].detail;
          return item;
        }),
      );
    }
  }
  function restart() {
    order = quizOrder();
    round = 0;
    selected = '';
    reason = -1;
    responses.length = 0;
    quiz();
  }
  click('answer', (k) => {
    if (!selected) {
      selected = k;
      quiz();
    }
  });
  click('reason', (k) => {
    if (reason < 0 && selected === 'B') {
      reason = +k;
      quiz();
    }
  });
  button('advance').onclick = () => {
    if (round === order.length - 1) {
      restart();
      return;
    }
    round++;
    selected = '';
    reason = -1;
    quiz();
  };
  button('restart').onclick = restart;

  const pages = { tymp, reflex, wideband, quiz };
  function show() {
    stop();
    const key = location.hash.slice(1);
    view = Object.hasOwn(pages, key) ? key : 'tymp';
    el('imm').dataset.view = view;
    each('page', (a, k) =>
      k === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'),
    );
    each('show', (node, k) => (node.hidden = k !== view));
    el('review').hidden = true;
    pages[view as keyof typeof pages]();
  }
  window.addEventListener('hashchange', show);
  show();
}
