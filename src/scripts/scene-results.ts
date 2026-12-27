import { unit, type Scene } from '../data/scene';
import { summary, dwell, type Run } from '../lib/scene-run';

function child(parent: HTMLElement, tag: string, text = '', className = '') {
  const n = document.createElement(tag);
  n.textContent = text;
  n.className = className;
  parent.append(n);
  return n;
}
function table(parent: HTMLElement, columns: string[], rows: (number | string)[][]) {
  const t = child(child(parent, 'div', '', 'as-table'), 'table');
  const head = child(child(t, 'thead'), 'tr');
  for (const name of columns) child(head, 'th', name);
  const body = child(t, 'tbody');
  for (const row of rows) {
    const tr = child(body, 'tr');
    for (const cell of row) child(tr, 'td', String(cell));
  }
}
const pct = (v: number | null) => (v === null ? '—' : +(v * 100).toFixed(1) + '%');

// Plot observed proportions at the actual distances between conditions. No fitted threshold.
function charts(parent: HTMLElement, s: Scene, run: Run, stats: ReturnType<typeof summary>) {
  const grid = child(parent, 'div', '', 'as-chart-grid');
  const multiple = stats.length > 1;
  const maxRt = Math.ceil(Math.max(...run.rows.map((r) => r.rt)) * 5) * 200;
  const x = (v: number) =>
    multiple ? 43 + (222 * (v - stats[0].value)) / (stats.at(-1)!.value - stats[0].value) : 154;
  for (const timing of multiple ? [false, true] : [true]) {
    const figure = child(grid, 'figure');
    const title = timing ? (multiple ? '反应时分布 · ms' : '首次报告时间 · ms') : '各条件下的观察比例';
    child(figure, 'figcaption', title);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 300 158');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', title + '，横轴为' + s.knobs[0][0] + '。详细数值见表格和逐试次记录。');
    figure.append(svg);
    function shape(name: string, attributes: Record<string, number | string>, text = '') {
      const node = document.createElementNS(svg.namespaceURI, name);
      for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, String(v));
      node.textContent = text;
      svg.append(node);
      return node;
    }
    const y = (fraction: number) => 125 - 106 * fraction;
    for (const v of [0, 0.5, 1]) {
      const pos = y(v);
      shape('line', { x1: 39, x2: 281, y1: pos, y2: pos, stroke: '#e5e4f1' });
      shape(
        'text',
        { x: 33, y: pos + 4, 'font-size': 11, 'text-anchor': 'end', fill: '#686983' },
        timing ? String(Math.round(v * maxRt)) : pct(v),
      );
    }
    let last: { x: number; y: number } | undefined;
    for (const r of stats) {
      const cx = x(r.value);
      shape(
        'text',
        { x: cx, y: 146, 'font-size': 11, 'text-anchor': 'middle', fill: '#454562' },
        unit(s, 0, r.value),
      );
      if (timing) {
        const observations = run.rows.filter((row) => row.values[0] === r.value);
        observations.forEach((row, i) => {
          const ms = Math.round(row.rt * 1000);
          const c = shape('circle', {
            cx: cx + (i - (r.n - 1) / 2) * 5,
            cy: y(ms / maxRt),
            r: 3.3,
            fill: '#187d7f',
            opacity: 0.82,
          });
          const hint = document.createElementNS(svg.namespaceURI, 'title');
          hint.textContent = ms + ' ms';
          c.append(hint);
        });
      } else if (r.rate !== null) {
        const cy = y(r.rate);
        if (last) shape('line', { x1: last.x, y1: last.y, x2: cx, y2: cy, stroke: '#927bc9', 'stroke-width': 2 });
        shape('circle', { cx, cy, r: 4.3, fill: '#6650ad' });
        last = { x: cx, y: cy };
      } else last = undefined;
    }
  }
}

export function results(s: Scene, run: Run, analysis: HTMLElement, raw: HTMLElement) {
  analysis.replaceChildren();
  raw.replaceChildren();
  const attention = s.id === 'attention',
    continuous = s.id === 'switching';
  const stats = summary(run);
  const metric = attention
    ? '判断正确率'
    : continuous
      ? '双流时间占已报告时长的比例'
      : '“' + s.answers[1] + '”报告率';
  child(analysis, 'h3', metric);
  const fixed = s.knobs.slice(1).map((k, i) => k[0] + ' ' + unit(s, i + 1, run.trials[0].values[i + 1]));
  child(analysis, 'p', fixed.join(' · '));
  if (!continuous || run.rows.length > 1) charts(analysis, s, run, stats);
  if (continuous)
    for (const r of stats) {
      const stat = child(analysis, 'div', '', 'as-stat');
      child(stat, 'span', unit(s, 0, r.value));
      const bar = child(child(stat, 'div'), 'i');
      bar.style.width = pct(r.rate ?? 0);
      child(stat, 'output', pct(r.rate));
    }
  if (continuous) {
    child(analysis, 'h3', '知觉转换时间线');
    child(
      analysis,
      'p',
      '青绿为一条声流，紫色为两条，浅灰为首次报告前。每行从 0 到 ' + run.rows[0].seconds + ' 秒。',
    );
    for (const [i, r] of run.rows.entries()) {
      const row = child(analysis, 'div', '', 'as-stat');
      child(row, 'span', '第 ' + (i + 1) + ' 次');
      const track = child(row, 'div', '', 'as-track');
      track.setAttribute('role', 'img');
      track.setAttribute(
        'aria-label',
        r.changes.map((e) => e.at.toFixed(2) + ' 秒开始听见' + s.answers[e.answer]).join('，'),
      );
      r.changes.forEach((c, j) => {
        const seg = child(track, 'i');
        const end = r.changes[j + 1]?.at ?? r.seconds;
        seg.style.left = (100 * c.at) / r.seconds + '%';
        seg.style.width = (100 * (end - c.at)) / r.seconds + '%';
        seg.dataset.answer = String(c.answer);
        seg.title = s.answers[c.answer] + ' · ' + c.at.toFixed(2) + '–' + end.toFixed(2) + ' s';
      });
      child(row, 'output', dwell(r).switches + ' 次切换');
    }
    child(
      analysis,
      'p',
      '共切换 ' +
        stats[0].switches +
        ' 次，双流 ' +
        stats[0].yes.toFixed(2) +
        ' 秒，已报告 ' +
        stats[0].weight.toFixed(2) +
        ' 秒。',
    );
  }
  table(
    analysis,
    [
      s.knobs[0][0],
      '已完成',
      ...(attention ? ['命中 / 目标', '虚报 / 干扰'] : continuous ? ['切换次数'] : [s.answers[1] + '次数']),
      attention ? '正确率' : continuous ? '双流占比' : '报告率',
      continuous ? '平均首报 ms' : '平均反应时 ms',
    ],
    stats.map((r) => [
      unit(s, 0, r.value),
      r.n,
      ...(attention
        ? [r.hits + ' / ' + r.targets, r.falseAlarms + ' / ' + (r.n - r.targets)]
        : [continuous ? r.switches : r.yes]),
      pct(r.rate),
      r.meanMs ?? '—',
    ]),
  );
  child(
    analysis,
    'p',
    continuous
      ? '首报从刺激开始计时，首次按键建立初始状态。相同按键不计为切换。'
      : '反应时从播放结束、选项开放后计时，含浏览器与操作延迟。未作答的条件留空。',
  );
  child(
    analysis,
    'p',
    run.simulated
      ? '模拟条件和概率由程序预设，仅用于练习分析，不能作为实验发现。'
      : '这里仅汇总本轮描述统计。请保留个体差异，避免根据少量试次推断群体规律。',
  );
  table(
    raw,
    [
      '试次',
      s.knobs[0][0],
      continuous ? '末次报告' : '回答',
      ...(attention ? ['增强位置', '判断'] : []),
      '反应时 ms',
      ...(continuous ? ['时刻 s / 报告'] : []),
    ],
    run.rows.map((r, i) => [
      i + 1,
      unit(s, 0, r.values[0]),
      s.answers[r.answer],
      ...(attention ? [r.target ? '高音' : '低音', !!r.answer === r.target ? '正确' : '错误'] : []),
      Math.round(1000 * r.rt),
      ...(continuous ? [r.changes.map((c) => c.at.toFixed(2) + ' / ' + s.answers[c.answer]).join(' · ')] : []),
    ]),
  );
}
