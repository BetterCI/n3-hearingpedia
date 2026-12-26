import { profiles, tests, reports, type Profile, type Test } from '../data/ci-cases';
import { conditions, listLength, speechLevel } from '../data/ci-visits';
import { start, records, exportAttempts, destination, type CaseSheet } from '../lib/ci-cases';
import { viewTest } from '../lib/case-session';
import { indices, electrode, bandName } from '../lib/ci-map';
import { levels, times } from '../lib/ci-objective';
import { brainTimes, zoomStart } from '../lib/ci-objective-advanced';
import { createChart, blue, violet, mint, gold } from './real-ear-plot';
import { el, btn, put, pressed, all, bind, initWorkbook } from './case-workbook';

const fmt = (v: number | null | undefined, unit = '') => (v == null ? '—' : String(+v.toFixed(2)) + unit);
const sites = indices.map((i) => i + 1);
const siteLabel = (v: number) => 'E' + v;
const percents = [0, 25, 50, 75, 100];
function scale(v: number[], step: number) {
  const max = Math.max(step, Math.ceil(Math.max(...v.map(Math.abs)) / step) * step);
  return [-max, -max / 2, 0, max / 2, max].map((n) => +n.toFixed(2));
}
function table(
  title: string,
  note: string,
  head: string[],
  rows: (number | string)[][],
  index?: number,
  choose?: (i: number) => void,
) {
  put('table-title', title);
  put('table-note', note);
  // Data and labels come only from the six built-in teaching records.
  el('readings-table').innerHTML =
    '<thead><tr>' +
    head.map((t) => `<th scope="col">${t}</th>`).join('') +
    '</tr></thead><tbody>' +
    rows
      .map(
        (row, i) =>
          `<tr class="${i === index ? 'selected' : ''}">` +
          row
            .map((x, j) =>
              j
                ? `<td>${x}</td>`
                : `<th scope="row">${choose ? `<button data-row="${i}">${x}</button>` : x}</th>`,
            )
            .join('') +
          '</tr>',
      )
      .join('') +
    '</tbody>';
  if (choose) bind('row', (v) => choose(+v));
}
export function initCICases() {
  const svg = document.querySelector<SVGSVGElement>('#rem-plot')!;
  const chart = createChart(svg);
  const room = el('open-room') as HTMLAnchorElement;
  const cache = new Map<string, ReturnType<typeof records>>();
  function read(p: Profile, s: CaseSheet) {
    const key = p.id + '-' + s.repeat;
    if (!cache.has(key)) cache.set(key, records(p, s.repeat));
    return cache.get(key)!;
  }
  const mode = (labels: string[], v: boolean) => {
    el('mode').hidden = false;
    el('context').hidden = true;
    all('mode').forEach((b, i) => {
      b.textContent = labels[i];
      pressed(b, i === Number(v));
    });
  };
  let last = '';
  function draw(p: Profile, s: CaseSheet) {
    const r = read(p, s),
      t = s.active,
      site = electrode(p.site),
      i = s.contact;
    if (last !== p.id + t) {
      el('table-wrap').scrollTop = el('table-wrap').scrollLeft = 0;
      last = p.id + t;
    }
    const dest = destination(p, s, r);
    room.href = room.dataset.root + dest.room + '/' + dest.query + '#' + dest.hash;
    room.textContent = dest.title + ' ↗';
    el('retest').hidden = !(p.repeatPrompt && !s.repeat && t === 'impedance');
    el('mode').hidden = true;
    el('context').hidden = false;
    put('context', p.ear + ' · ' + site + ' · ' + p.level + ' 级');
    const blocked = r.impedance[p.site].blocked;
    const missing = (blocked && ['ecap', 'soe', 'eabr'].includes(t)) || (t === 'soe' && !r.soe);
    el('empty').hidden = !missing;
    el('readings').hidden = missing;
    svg.style.display = missing ? 'none' : '';
    room.hidden = missing;
    if (missing) {
      const reason = blocked
        ? '该电极的初测阻抗有提示，请先在病例中复测阵列。'
        : '本例没有通过判据的同级 ECAP 参考振幅，无法计算归一化空间曲线。';
      put('plot-title', site + ' · ' + reports[t]);
      put('empty-title', blocked ? '等待阻抗复测' : '缺少参考振幅');
      put('empty-reason', reason);
      put('return-test', blocked ? '去复测阻抗' : '查看 ECAP 记录');
      put('plot-description', reason);
      put('legend', '');
      put('plot-note', '');
      btn('return-test').onclick = () => {
        viewTest(s, blocked ? 'impedance' : 'ecap');
        refresh();
      };
      table('本项暂无可用数值', '缺少记录时不补零，也不代填其他电极的结果。', [], []);
      return;
    }
    const choose = (j: number) => {
      if (t === 'map' || t === 'impedance') s.contact = j;
      if (t === 'soe') s.masker = j;
      if (t === 'ecap') s.level = levels[j];
      if (t === 'speech') s.condition = j;
      draw(p, s);
    };
    if (t === 'impedance') {
      const rows = r.impedance,
        at = rows[i],
        repeat = r.setup.repeat;
      put('context', repeat ? '初测与复测' : '12 个电极');
      chart({
        title: '阵列阻抗',
        unit: '阻抗 · kΩ',
        xLabel: '电极',
        x: sites,
        format: siteLabel,
        selected: i,
        choose,
        y: p.scenario === 0 ? [0, 5, 10, 15, 20, 25, 30] : [0, 2, 4, 6, 8, 10],
        series: [
          { name: '初测', color: repeat ? blue : mint, values: rows.map((r) => r.first), dots: true },
          ...(repeat ? [{ name: '复测', color: mint, values: rows.map((r) => r.value), dots: true }] : []),
        ],
        note: '点击电极查看读数 · 高低值提示由本例预设',
        stats: [
          ['电极', electrode(i)],
          ['初测', fmt(at.first, ' kΩ')],
          ['复测', fmt(at.second, ' kΩ'), mint],
          ['状态', at.status, at.blocked ? gold : mint],
        ],
      });
      table(
        '阻抗记录',
        '初测与复测使用同一电极编号。切到调机方案可对照该电极的启用状态。',
        ['电极', '初测 · kΩ', '复测 · kΩ', '提示'],
        rows.map((v, k) => [electrode(k), v.first, fmt(v.second), v.status]),
        i,
        choose,
      );
    } else if (t === 'map') {
      const a = r.a.sites,
        b = r.b.sites,
        c = b[i];
      put('context', r.b.redistribute ? 'B · 重分配' : 'B · 原分频');
      chart({
        title: '方案 A 与 B',
        unit: '教学相对值',
        xLabel: '电极',
        x: sites,
        format: siteLabel,
        y: percents,
        selected: i,
        choose,
        series: [
          { name: 'A · T', color: blue, dash: '4 4', values: a.map((x) => x.t) },
          { name: 'A · C', color: violet, dash: '4 4', values: a.map((x) => x.c) },
          ...(['t', 'c'] as const).map((key) => ({
            name: 'B · ' + key.toUpperCase(),
            color: key === 't' ? mint : gold,
            dots: true,
            values: b.map((x) => x[key]),
            missing: indices.filter((n) => !b[n].on),
          })),
        ],
        note: 'B 停用的电极留空 · 两套方案数值相同时曲线重合',
        stats: [
          ['当前电极', electrode(i)],
          ['A 范围', String(a[i].c - a[i].t)],
          ['B 范围', c.on ? String(c.c - c.t) : '停用', mint],
          ['B 频带空档', fmt(r.info.gap, ' Hz'), gold],
        ],
      });
      table(
        '方案 B · 启用 ' + r.info.active + ' / 12',
        (p.previous ? 'A 是上次使用的方案。' : 'A 为参考方案。') + 'B 为本次方案，设置频率范围 200–6000 Hz。',
        ['电极', 'A · T / C', 'B · T / C', 'B · 分配频带'],
        b.map((v, k) => [
          electrode(k),
          a[k].t + ' / ' + a[k].c,
          v.on ? v.t + ' / ' + v.c : '停用',
          bandName(r.bands[k]),
        ]),
        i,
        choose,
      );
    } else if (t === 'ecap') {
      const g = r.ecap!,
        index = levels.indexOf(s.level),
        v = g.rows[index];
      mode(['增长曲线', '双次波形'], s.wave);
      if (s.wave) {
        chart({
          title: site + ' · ' + s.level + ' 级 ECAP',
          unit: '电位 · μV',
          xLabel: '时间 · ms',
          x: times,
          labels: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2],
          selected: v.detected ? v.mark.n : 0,
          y: scale([...v.a.net, ...v.b.net], 40),
          series: [
            { name: '平均', values: v.mean, color: mint },
            { name: '重复 1', values: v.a.net, color: blue, dash: '3 4' },
            { name: '重复 2', values: v.b.net, color: violet, dash: '4 3' },
          ],
          markers: v.detected
            ? [
                { index: v.mark.n, name: 'N1', color: gold, below: true },
                { index: v.mark.p, name: 'P2', color: gold },
              ]
            : [],
          note: '每次平均 128 次 · 点选表内其他刺激级可切换波形',
          stats: [
            ['检出', v.detected ? '通过' : '未检出', mint],
            ['峰峰值', fmt(v.detected ? v.mark.amp : null, ' μV')],
            ['重复相关', fmt(v.similarity)],
            ['判据下限', fmt(v.floor, ' μV')],
          ],
        });
      } else {
        const top = Math.max(40, Math.ceil(Math.max(...g.rows.map((v) => v.mark.amp)) / 40) * 40);
        const fit = g.result;
        chart({
          title: site + ' · ECAP 增长曲线',
          x: [0, 10, ...levels],
          y: [0, top / 4, top / 2, (top * 3) / 4, top],
          unit: '峰峰值 · μV',
          xLabel: '刺激级',
          selected: index + 2,
          choose: (j) => choose(Math.max(0, j - 2)),
          series: [
            { name: '候选峰峰值', values: [0, 0, ...g.rows.map((v) => v.mark.amp)], startAt: 2, color: mint },
          ],
          guides: fit
            ? [{ x1: fit.threshold, y1: 0, x2: 90, y2: (90 - fit.threshold) * fit.slope, color: gold }]
            : [],
          markers: g.rows.map((v, k) => ({
            index: k + 2,
            name: v.detected ? '✓' : '×',
            color: v.detected ? mint : gold,
          })),
          note: '✓ 通过判据　× 未通过 · 点选刺激级后可切换至双次波形',
          stats: [
            ['当前级', String(s.level)],
            ['最低检出级', g.first === null ? '未检出' : String(g.first), mint],
            ['可拟合点', String(g.used.length)],
            ['拟合截距', fmt(fit?.threshold), gold],
          ],
        });
      }
      table(
        site + ' · 各级记录',
        '未通过时仍列出候选幅度。至少三个有效点才能尝试拟合。',
        ['刺激级', '候选幅度 · μV', '重复相关', '结果'],
        g.rows.map((v) => [v.level, fmt(v.mark.amp), fmt(v.similarity), v.detected ? '检出' : '未检出']),
        index,
        choose,
      );
    } else if (t === 'soe') {
      const g = r.soe!,
        at = g.rows[s.masker];
      chart({
        title: site + ' · 空间扩散函数',
        unit: '相对重叠 · %',
        xLabel: '掩蔽电极',
        x: sites,
        format: siteLabel,
        y: percents,
        selected: s.masker,
        choose,
        series: [
          {
            name: '固定探测电极 ' + site,
            color: mint,
            values: g.rows.map((v) => (v.ratio ?? 0) * 100),
            missing: g.rows.filter((v) => v.ratio === null).map((v) => v.index),
            dots: true,
          },
        ],
        guides: [
          { x1: 1, y1: 50, x2: 12, y2: 50, color: gold },
          ...[g.left, g.right].flatMap((x) =>
            x === null ? [] : [{ x1: x, x2: x, y1: 0, y2: 50, color: gold }],
          ),
        ],
        note: '半高全宽以电极间距表示 · 不跨缺测点或边界补齐交点',
        stats: [
          ['掩蔽电极', electrode(s.masker)],
          ['相对重叠', at.ratio === null ? '—' : fmt(at.ratio * 100, '%')],
          ['模拟振幅', fmt(at.amp, ' μV')],
          ['半高全宽', fmt(g.width), gold],
        ],
      });
      table(
        '掩蔽电极扫描',
        '扩散参数 σ 为 ' + p.sigma + '。模拟曲线只描述该探测条件下的相对重叠。',
        ['掩蔽电极', '距离 · 间距', '重叠', '振幅 · μV'],
        g.rows.map((v) => [
          electrode(v.index),
          v.separation,
          v.ratio === null ? '待复核' : fmt(v.ratio * 100, '%'),
          fmt(v.amp),
        ]),
        s.masker,
        choose,
      );
    } else if (t === 'eabr') {
      const g = r.brain!,
        peaks = [g.early, g.late];
      const traces = [g.mean, g.a, g.b].map((x) => x.slice(zoomStart));
      chart({
        title: site + ' · 头皮 eABR',
        unit: '头皮电位 · μV',
        xLabel: '时间 · ms',
        x: brainTimes.slice(zoomStart),
        labels: [1.2, 2, 3, 4, 5, 6, 7, 8],
        y: scale(traces.flat(), 0.2),
        selected: s.cursor - zoomStart,
        choose: (j) => {
          s.cursor = j + zoomStart;
          draw(p, s);
        },
        series: traces.map((values, k) => ({
          name: ['平均', '重复 1', '重复 2'][k],
          values,
          color: [mint, blue, violet][k],
          dash: k ? '4 4' : undefined,
        })),
        markers: peaks.flatMap((v) =>
          v.mark ? [{ index: v.mark.index - zoomStart, name: v.label, color: gold }] : [],
        ),
        note: '每次平均 1024 次 · 显示 1.20–8.00 ms，点选波形查看时间',
        stats: [
          ['游标', fmt(brainTimes[s.cursor], ' ms')],
          ['eIII', fmt(g.early.mark?.time, ' ms')],
          ['eV', fmt(g.late.mark?.time, ' ms')],
          ['峰间期', fmt(g.gap, ' ms'), mint],
        ],
      });
      table(
        '头皮重复记录',
        '两峰分别判读。只在两峰均通过时计算峰间期。',
        ['成分', '重复 1 · ms', '重复 2 · ms', '重复相关', '判据'],
        peaks.map((v) => [
          v.label,
          fmt(v.x.time),
          fmt(v.y.time),
          fmt(v.similarity),
          v.mark ? '通过' : '未通过',
        ]),
      );
    } else {
      const rows = r.speech,
        at = rows[s.condition],
        x = rows.map((_, j) => j);
      const result = s.previous ? at.before! : at.now;
      put('context', p.ear + ' · 单侧人工耳蜗');
      if (p.previous) mode(['本次', '上次'], s.previous);
      chart({
        title: '声场识词成绩',
        x,
        y: percents,
        selected: s.condition,
        choose,
        unit: '识词率 · %',
        xLabel: '条件 · dB SNR',
        format: (v) => ['安静', '+10', '+5', '0'][v],
        series: [
          { name: '本次 · B', color: mint, values: rows.map((v) => v.now.rate) },
          ...(p.previous
            ? [{ name: '上次 · A', color: violet, dash: '4 4', values: rows.map((v) => v.before!.rate) }]
            : []),
        ],
        note: '各条件独立计分，每组 ' + listLength + ' 词 · 言语固定 ' + speechLevel + ' dB SPL',
        stats: [
          ['计分记录', s.previous ? '上次' : '本次'],
          ['条件', conditions[s.condition]],
          ['答对', result.hits + ' / ' + result.total],
          ['识词率', fmt(result.rate, '%'), mint],
        ],
      });
      table(
        '条件对照 · ' + (s.previous ? '上次' : '本次') + '计分',
        '95% 区间随所选记录切换。点选条件后，可到言语测听室按同组答对数练习逐词计分。',
        ['条件', ...(p.previous ? ['上次 · A'] : []), '本次 · B', '所选记录 95% 区间'],
        rows.map((v) => {
          const band = s.previous ? v.before! : v.now;
          return [
            v.label,
            ...(v.before ? [v.before.hits + '/50'] : []),
            v.now.hits + '/50',
            fmt(band.low, '%') + '–' + fmt(band.high, '%'),
          ];
        }),
        s.condition,
        choose,
      );
    }
  }
  const { current, refresh } = initWorkbook<Test, Profile, CaseSheet>({
    profiles,
    tests,
    title: (t) => reports[t],
    openCase: start,
    draw,
    summary: (p, s, t) => read(p, s).brief[t],
    waiting: (p, s, t) => !!p.repeatPrompt && !s.repeat && !['speech', 'map'].includes(t),
    blocked: (p, s, t) => read(p, s).impedance[p.site].blocked && ['ecap', 'soe', 'eabr'].includes(t),
    description: (p) => `${p.age} 岁 · ${p.ear} · 开机 ${p.month} 个月`,
    filename: 'hearingpedia-ci-cases.csv',
    historyCSV: exportAttempts,
  });
  btn('repeat').onclick = () => {
    current().s.repeat = true;
    refresh();
  };
  bind('mode', (v) => {
    const { s } = current();
    if (s.active === 'ecap') s.wave = !!Number(v);
    else s.previous = !!Number(v);
    refresh();
  });
}
