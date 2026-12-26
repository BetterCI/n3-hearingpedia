import { tabs, lessons } from '../data/ci-map';
import { ciQuery, readCIQuery } from '../lib/ci-link';
import { visitFrom } from '../data/ci-visits';
import {
  assign,
  baseline,
  bandName,
  coverage,
  electrode,
  indices,
  mapped,
  places,
  setLimit,
  snapshot,
  type Program,
} from '../lib/ci-map';
import { drawChart, chartInfo, type View } from './ci-map-chart';
import { initAudio } from './ci-map-audio';
import { mint, violet, gold } from './real-ear-plot';
const el = (id: string) => document.getElementById(id)!;
const btn = (id: string) => el(id) as HTMLButtonElement;
const input = (id: string) => el(id) as HTMLInputElement;
const put = (id: string, v: string | number) => (el(id).textContent = String(v));
const all = (key: string) => document.querySelectorAll<HTMLButtonElement>('#mapping [data-' + key + ']');
const press = (key: string, n: number) =>
  all(key).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset[key]) === n)));
const bind = (key: string, fn: (n: number) => void) =>
  all(key).forEach((b) => (b.onclick = () => fn(Number(b.dataset[key]))));
const out = (p: Program, i: number, x: number) => mapped(p.sites[i], x, p.mu).toFixed(1);
const highRollOff = () => {
  const p = baseline();
  [5, 10, 16, 22].forEach((d, k) => (p.sites[8 + k].c -= d));
  return p;
};
export function initMapping() {
  const initial = readCIQuery(location.search);
  const visit = visitFrom(location.search);
  const repeated = new URLSearchParams(location.search).get('repeat') === '1';
  if (visit) {
    const cases = el('ci-cases-link') as HTMLAnchorElement;
    cases.hash = 'case-' + visit.id;
    cases.textContent = '综合病例 CI-' + visit.id + ' · ' + visit.ear + ' ↗';
    put('origin', '本页为 CI-' + visit.id + ' 的独立练习副本，修改不回写随访记录。');
  } else if (initial.program) put('origin', '已从客观检查室载入模拟方案 B。');
  let a = baseline(),
    b = initial.program ?? highRollOff(),
    i = initial.index ?? 9,
    level = -30,
    compare = true,
    view: View = 'map';
  const svg = document.querySelector<SVGSVGElement>('#ci-plot')!;
  const audio = initAudio();
  const undo: { a: Program; b: Program; i: number; level: number; compare: boolean; locked: boolean }[] = [];
  const tr = document.querySelectorAll<HTMLTableRowElement>('#rows tr');
  const site = () => b.sites[i];
  function remember() {
    undo.push(structuredClone({ a, b, i, level, compare, locked: input('lock').checked }));
    if (undo.length > 50) undo.shift();
  }
  function edit(fn: () => void) {
    remember();
    fn();
    render();
  }
  function slider(id: string, fn: (n: number) => void) {
    const node = input(id);
    let moving = false;
    node.oninput = () => {
      if (!moving) {
        remember();
        moving = true;
      }
      fn(Number(node.value));
      render();
    };
    node.onchange = node.onblur = () => {
      moving = false;
    };
  }
  function draw() {
    drawChart(svg, view, a, b, i, level, compare, (n) => {
      if (view === 'curve') level = n;
      else i = n;
      render();
    });
  }
  new ResizeObserver(draw).observe(svg);
  function plot() {
    const s = site(),
      stats = coverage(b),
      active = stats.active + ' / 12';
    const label = electrode(i),
      range = assign(b)[i];
    put('current', label);
    input('enabled').checked = s.on;
    press('site', i);
    press('compare', +compare);
    press('reassign', +b.redistribute);
    all('site').forEach((button, j) => {
      button.classList.toggle('muted-site', !b.sites[j].on);
      button.setAttribute('aria-label', electrode(j) + (b.sites[j].on ? ' 已启用' : ' 已关闭'));
    });
    input('threshold').value = String(s.t);
    input('comfort').value = String(s.c);
    input('threshold').disabled = input('comfort').disabled = input('lock').disabled = !s.on;
    put('width', s.on ? `${s.c} − ${s.t} = ${s.c - s.t}` : '已关闭');
    put('t-out', s.t);
    put('c-out', s.c);
    all('shift').forEach((button) => (button.disabled = !stats.active));
    input('low').value = String(b.low);
    put('lo-out', b.low + ' Hz');
    input('high').value = String(b.high);
    put('hi-out', b.high + ' Hz');
    input('level').value = String(level);
    put('level-out', level + ' dB');
    input('mu').value = String(b.mu);
    put('mu-out', b.mu);
    const old: [string, string] = ['A · 参考', violet];
    const ref: [string, string][] = compare ? [old] : [];
    const silent = label + ' 已关闭，保留原设置。勾选「启用此电极」可恢复输出。';
    if (view === 'map') {
      chartInfo(
        '电极与动态范围',
        [...ref, ['B · 阈值 T', mint], ['B · 舒适上界 C', gold]],
        '选择图中列或电极编号 · 竖条长度表示 C − T，× 表示已关闭',
        [
          ['当前电极', label, mint],
          ['启用电极', active],
          ['此处动态范围', s.on ? String(s.c - s.t) : '—', gold],
          ['平均动态范围', stats.mean?.toFixed(1) ?? '—'],
        ],
      );
      put(
        'edit-note',
        s.on
          ? `${label} 分配到 ${bandName(range)}。${input('lock').checked ? '已锁定宽度，移动 T 或 C 时另一端会跟随。' : '调节 T 或 C，观察竖条长度。两者至少相差 1。'}`
          : silent,
      );
    } else if (view === 'bands') {
      chartInfo(
        '输入频带与载波位置',
        [...ref, ['B · 输入频带', mint], ['固定载波中心', gold]],
        '纵轴按对数排列 · 黄色短线为每个位置的合成载波带中心',
        [
          ['当前电极', label, mint],
          ['启用电极', active],
          ['名义缺口', Math.round(stats.gap) + ' Hz', gold],
          ['覆盖带宽', Math.round(stats.span) + ' Hz'],
        ],
      );
      put(
        'edit-note',
        !stats.active
          ? '所有电极都已关闭，没有可用频带。可选择「全部启用」恢复。'
          : `${label} 的固定载波带为 ${bandName(places[i])}。${s.on ? '当前输入带为 ' + bandName(range) + '。' : '当前无输入。'}${stats.active === 12 ? '先关闭部分电极，再比较两种策略。' : ''}`,
      );
    } else if (view === 'curve') {
      put('curve-site', label + ' · μ = ' + b.mu);
      chartInfo('输入与映射输出', [['B · 当前', mint], old], '点选图中位置读取输出 · −50 dB 以下不输出', [
        ['电极', label],
        ['相对输入', level + ' dB'],
        ['A 的输出', out(a, i, level), violet],
        ['B 的输出', out(b, i, level), mint],
      ]);
      put(
        'edit-note',
        !s.on
          ? silent
          : level < -50
            ? '当前低于模型输入门限，即使 T 大于零也没有输出。'
            : `${label} 的 T 为 ${s.t}，C 为 ${s.c}。改变 μ 后，比较中间输入的输出和两个端点。`,
      );
    }
    draw();
  }
  function table() {
    const boundsA = assign(a),
      boundsB = assign(b);
    const state = (p: Program, j: number) => {
      const r = p.sites[j];
      return r.on ? r.t + ' / ' + r.c : '已关闭';
    };
    let changed = 0;
    tr.forEach((row, j) => {
      const diff =
        JSON.stringify(a.sites[j]) !== JSON.stringify(b.sites[j]) ||
        bandName(boundsA[j]) !== bandName(boundsB[j]) ||
        (b.sites[j].on && a.mu !== b.mu);
      if (diff) changed++;
      row.classList.toggle('current', i === j);
      row.classList.toggle('changed', diff);
      const s = b.sites[j];
      const values = [
        state(a, j),
        state(b, j),
        s.on ? String(s.c - s.t) : '—',
        bandName(boundsA[j]),
        bandName(boundsB[j]),
        out(a, j, level) + ' → ' + out(b, j, level),
      ];
      values.forEach((v, k) => (row.cells[k + 1].textContent = v));
    });
    put('test-label', level + ' dB · 输出 A → B');
    put(
      'comparison',
      `A 启用 ${coverage(a).active} 个电极，B 启用 ${coverage(b).active} 个。${changed} 个电极的参数或输入频带有变化。`,
    );
  }
  function render() {
    const link = el('open-objective') as HTMLAnchorElement;
    link.search = ciQuery(i, b, visit?.id, repeated);
    link.textContent = '带方案 B 检查 ' + electrode(i) + ' ↗';
    all('page').forEach((button) =>
      button.dataset.page === view
        ? button.setAttribute('aria-current', 'page')
        : button.removeAttribute('aria-current'),
    );
    all('for').forEach((node) => (node.hidden = !node.dataset.for!.split(' ').includes(view)));
    svg.style.display = view === 'listen' ? 'none' : '';
    btn('undo').disabled = undo.length === 0;
    btn('restore-b').disabled = btn('save-a').disabled = JSON.stringify(a) === JSON.stringify(b);
    if (view === 'listen') audio.enter(a, b);
    else {
      audio.leave();
      plot();
    }
    table();
  }
  function navigate() {
    view = tabs.find((t) => '#' + t[0] === location.hash)?.[0] ?? 'map';
    render();
  }
  function jump(target: View) {
    if (location.hash === '#' + target) navigate();
    else location.hash = target;
    el(target).scrollIntoView({ block: 'start' });
  }
  function reset() {
    a = baseline();
    b = highRollOff();
    i = 9;
    level = -30;
    compare = true;
    input('lock').checked = false;
  }
  bind('site', (n) => {
    i = n;
    render();
  });
  bind('row', (n) => {
    i = n;
    jump(view === 'listen' ? 'map' : view);
  });
  bind('compare', (v) => {
    compare = !!v;
    render();
  });
  input('enabled').onchange = () => edit(() => (site().on = input('enabled').checked));
  input('lock').onchange = render;
  slider('threshold', (v) => setLimit(site(), 't', v, input('lock').checked));
  slider('comfort', (v) => setLimit(site(), 'c', v, input('lock').checked));
  bind('shift', (v) =>
    edit(() => {
      for (const s of b.sites) if (s.on) setLimit(s, 't', s.t + v, true);
    }),
  );
  bind('reassign', (v) => edit(() => (b.redistribute = !!v)));
  slider('low', (v) => (b.low = v));
  slider('high', (v) => (b.high = v));
  btn('gap').onclick = () =>
    edit(() => {
      indices.slice(4, 8).forEach((j) => (b.sites[j].on = false));
    });
  btn('activate').onclick = () => edit(() => b.sites.forEach((s) => (s.on = true)));
  input('level').oninput = () => {
    level = Number(input('level').value);
    render();
  };
  slider('mu', (v) => (b.mu = v));
  btn('reset-site').onclick = () => edit(() => (b.sites[i] = { ...a.sites[i] }));
  btn('save-a').onclick = () => edit(() => (a = structuredClone(b)));
  btn('restore-b').onclick = () => edit(() => (b = structuredClone(a)));
  btn('baseline').onclick = () => edit(reset);
  btn('undo').onclick = () => {
    const prev = undo.pop();
    if (prev) {
      ({ a, b, i, level, compare } = prev);
      input('lock').checked = prev.locked;
      render();
    }
  };
  bind('exercise', (j) => {
    remember();
    reset();
    b = baseline();
    i = 5;
    if (j === 0) {
      input('lock').checked = true;
      setLimit(site(), 't', site().t + 10, true);
    }
    if (j === 1) indices.slice(4, 8).forEach((k) => (b.sites[k].on = false));
    if (j === 2) b.mu = 2;
    if (j === 3) indices.slice(8).forEach((k) => (b.sites[k].on = false));
    jump(lessons[j][2]);
  });
  btn('download').onclick = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob(['\uFEFF', snapshot(a, b, level)], { type: 'text/csv;charset=utf-8' }),
    );
    link.download = 'ci-map-teaching-AB.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  window.addEventListener('hashchange', navigate);
  navigate();
}
