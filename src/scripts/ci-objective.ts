import { pages, tasks, type Page } from '../data/ci-objective';
import { electrode, indices } from '../lib/ci-map';
import { ciQuery, readCIQuery } from '../lib/ci-link';
import { visitFrom } from '../data/ci-visits';
import {
  defaults,
  arrayReport,
  impedance,
  quality,
  levels,
  times,
  measure,
  growth,
  peaks,
  csv,
  type Setup,
} from '../lib/ci-objective';
import { createChart, mint, blue, violet, gold } from './real-ear-plot';
import {
  recovery,
  spread,
  eabr,
  intervals,
  referenceTau,
  referenceSigma,
  t0,
  brainTimes,
  zoomStart,
} from '../lib/ci-objective-advanced';

const el = (id: string) => document.getElementById(id)!;
const input = (id: string) => el(id) as HTMLInputElement;
const btn = (id: string) => el(id) as HTMLButtonElement;
const put = (id: string, v: string | number) => (el(id).textContent = String(v));
const all = (attr: string) => document.querySelectorAll<HTMLButtonElement>('#objective [data-' + attr + ']');
const press = (key: string, value: number) =>
  all(key).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset[key]) === value)));
function bind(key: string, fn: (value: number) => void) {
  all(key).forEach((b) => (b.onclick = () => fn(Number(b.dataset[key]))));
}
const fmt = (v: number) => String(+v.toFixed(2));
const amp = (v: number) => v.toFixed(1) + ' μV';
const ms = (i: number) => times[i].toFixed(2);
const scale = (rows: number[][], step: number) => {
  const max = Math.ceil(Math.max(...rows.flat().map(Math.abs)) / step) * step;
  return [-max, -max / 2, 0, max / 2, max];
};
const xLabels = [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2];
type Reading = NonNullable<ReturnType<typeof measure>>;
export function initObjective() {
  const svg = document.querySelector<SVGSVGElement>('#rem-plot')!;
  const chart = createChart(svg);
  const link = readCIQuery(location.search);
  const visit = visitFrom(location.search);
  const params = new URLSearchParams(location.search);
  const level = Number(params.get('level'));
  const masker = Number(params.get('masker')) - 1;
  const brainIndex = Number(params.get('cursor'));
  if (visit) {
    const cases = el('ci-cases-link') as HTMLAnchorElement;
    cases.hash = 'case-' + visit.id;
    cases.textContent = '综合病例 CI-' + visit.id + ' · ' + visit.ear + ' ↗';
  }
  const scenario = el('scenario') as HTMLSelectElement;
  const preferred = [3, 5, 5];
  let view: Page = 'impedance';
  let s: Setup = {
    ...defaults,
    scenario: visit?.scenario ?? (location.hash === '#soe' ? 1 : 0),
    repeat: !!visit && params.get('repeat') === '1',
    site: link.index ?? visit?.site ?? (location.hash && location.hash !== '#impedance' ? 5 : 3),
  };
  let stim = visit ? (levels.includes(level) ? level : visit.level) : 70,
    cursor = 29,
    raw = false,
    manual = false,
    selected = 0,
    checked = false;
  let marks = [24, 68],
    file = '';
  const advancedDefaults = {
    mpi: intervals.indexOf(1),
    tau: referenceTau,
    sigma: referenceSigma,
    masker: s.site,
    count: 1024,
    delay: 0,
    zoom: true,
    brainCursor: 215,
  };
  let extra = {
    ...advancedDefaults,
    sigma: visit?.sigma ?? referenceSigma,
    brainCursor:
      visit && Number.isInteger(brainIndex) && brainIndex >= zoomStart && brainIndex < brainTimes.length
        ? brainIndex
        : advancedDefaults.brainCursor,
    masker: visit && indices.includes(masker) ? masker : s.site,
  };
  const omit = new Map<string, number[]>();
  const key = () => [s.scenario, s.site, s.averages].join('-');
  const exclusions = () => omit.get(key()) ?? [];
  const site = () => electrode(s.site);
  const current = () => impedance(s.scenario, s.site, s.repeat);
  function resetMark() {
    marks = [24, 68];
    cursor = 29;
    selected = 0;
    checked = false;
  }
  function reset(n: number, i = preferred[n]) {
    s = { ...defaults, scenario: n, site: i };
    extra = { ...advancedDefaults, masker: i };
    stim = 70;
    manual = false;
    raw = false;
    omit.clear();
    resetMark();
  }
  function changeSite(i: number) {
    s.site = i;
    extra.masker = i;
    resetMark();
    render();
  }
  function go(target: Page) {
    if (location.hash === '#' + target) render();
    else location.hash = target;
    el(target).scrollIntoView({ block: 'start' });
  }
  function report(
    title: string,
    note: string,
    labels: string[],
    rows: (string | number)[][],
    content: string,
    action?: 'site' | 'trial' | 'mpi' | 'masker',
  ) {
    put('report-title', title);
    put('report-note', note);
    file = content;
    btn('download').disabled = !content;
    const table = el('report');
    const focus =
      action === 'site' ? s.site : action === 'trial' ? levels.indexOf(stim) : action ? extra[action] : -1;
    table.innerHTML =
      '<thead><tr>' +
      labels.map((v) => `<th scope="col">${v}</th>`).join('') +
      '</tr></thead><tbody>' +
      rows
        .map(
          (r, i) =>
            `<tr class="${focus === i ? 'selected' : ''}">` +
            r
              .map((c, j) => `<td>${action && j === 0 ? `<button data-pick="${i}">${c}</button>` : c}</td>`)
              .join('') +
            '</tr>',
        )
        .join('') +
      '</tbody>';
    if (action)
      bind('pick', (i) => {
        if (action === 'site') {
          changeSite(i);
          go('impedance');
        } else if (action === 'trial') {
          stim = levels[i];
          resetMark();
          go('ecap');
        } else {
          extra[action] = i;
          go(view);
        }
      });
  }
  function showImpedance() {
    const contacts = arrayReport(s),
      r = contacts[s.site],
      flags = contacts.filter((v) => v.blocked);
    const second = r.second === null ? '—' : fmt(r.second);
    put('first', fmt(r.first));
    put('second', second);
    put('delta', r.second === null ? '—' : fmt(r.second - r.first));
    put('round', s.repeat ? '初测与复测' : '初测 · 12 个电极');
    btn('repeat').disabled = s.repeat;
    put('repeat', s.repeat ? '已完成复测' : '复测全部电极');
    btn('flagged').disabled = flags.length === 0 || (flags.length === 1 && r.blocked);
    const first = contacts.map((v) => v.first);
    const strong = Math.max(...first) > 12;
    chart({
      title: '电极阻抗分布',
      note: '点选电极查看读数 · ! 为初测提示，× 为复测后仍有提示',
      x: indices.map((i) => i + 1),
      format: (v) => 'E' + v,
      y: strong ? [0, 5, 10, 15, 20, 25, 30] : [0, 2, 4, 6, 8, 10],
      unit: '阻抗 · kΩ',
      xLabel: '电极编号',
      selected: s.site,
      choose: changeSite,
      series: [
        { name: '初测', color: mint, values: first },
        ...(s.repeat
          ? [{ name: '复测', color: blue, values: contacts.map((v) => v.value), dash: '5 4' }]
          : []),
      ],
      markers: contacts.flatMap((v, index) =>
        impedance(s.scenario, index, false).blocked
          ? [{ index, name: s.repeat && v.blocked ? '×' : '!', color: gold }]
          : [],
      ),
      stats: [
        ['电极', site(), mint],
        ['初测', fmt(r.first) + ' kΩ'],
        ['复测', s.repeat ? second + ' kΩ' : '待复测', blue],
        ['待复核', flags.length + ' / 12', gold],
      ],
    });
    put(
      'tip',
      r.blocked
        ? s.repeat
          ? '低值提示仍在。本例暂不判读该电极的 ECAP。请对照其他电极，单凭阻抗无法确定原因。'
          : '先复测阵列，比较提示是否仍在。初测出现高值或低值，不足以单独判定回路故障。'
        : r.status === '复测回落'
          ? 'E4 复测值回落，模拟提示已解除。可以继续查看该电极的 ECAP。'
          : '当前电极没有待复核的阻抗提示。是否能记录到重复的神经反应，还需要看波形。',
    );
    report(
      '12 电极阻抗记录',
      '选择编号查看对应电极。变化量为复测减初测，单位均为 kΩ。',
      ['电极', '初测', '复测', '变化量', '检查状态'],
      contacts.map((v, i) => [
        electrode(i),
        fmt(v.first),
        v.second === null ? '—' : fmt(v.second),
        v.second === null ? '—' : fmt(v.second - v.first),
        v.status,
      ]),
      csv(
        s,
        ['electrode', 'initial_kohm', 'repeat_kohm', 'change_kohm', 'status'],
        contacts.map((v, i) => [
          electrode(i),
          v.first,
          v.second,
          v.second === null ? null : v.second - v.first,
          v.status,
        ]),
      ),
      'site',
    );
  }
  function showBlocked() {
    put('unavailable-note', '该电极的模拟阻抗需要先复核。');
    put('plot-title', site() + ' · 暂停判读');
    put('legend', '');
    put('plot-note', '');
    put('plot-description', '当前电极的阻抗需要先复核。');
    el('readings').replaceChildren();
    put('why', site() + ' · ' + current().status);
    put(
      'tip',
      s.repeat
        ? '复测仍有提示。可切换到 E6，继续学习波形判读。'
        : '回到阻抗遥测完成复测，或切换到没有提示的电极。',
    );
    report('暂无可用的神经反应记录', '该电极的阻抗仍待复核，未生成神经反应或阈值。', [], [], '');
  }
  function showWave(r: Reading) {
    const { mean, mark } = r,
      reason = quality(s);
    const [n, p] = manual ? marks : [mark.n, mark.p];
    const valid = r.detected && !reason;
    const display = manual || valid;
    const amplitude = mean[p] - mean[n];
    press('manual', Number(manual));
    press('peak', selected);
    btn('compare-peaks').hidden = !manual;
    btn('peak-reset').disabled = !manual;
    [n, p].forEach((v, i) => {
      input('manual' + i).value = String(v);
      input('manual' + i).disabled = !manual;
      put('latency' + i, display ? ms(v) : '—');
    });
    const max = scale([mean, r.a.net, r.b.net], 40);
    chart({
      title: site() + ' · 电诱发复合动作电位',
      x: times,
      labels: xLabels,
      y: max,
      unit: '电位 · μV',
      xLabel: '时间 · ms',
      selected: manual ? marks[selected] : cursor,
      series: [
        { name: '平均', color: mint, values: mean },
        { name: '重复 1', color: blue, values: r.a.net, dash: '4 4' },
        { name: '重复 2', color: violet, values: r.b.net, dash: '4 4' },
      ],
      markers: display
        ? [
            { index: n, name: 'N1', color: gold, below: true },
            { index: p, name: 'P2', color: gold },
          ]
        : [],
      window: [0.95, 1.2],
      note: manual
        ? '先选 N1 或 P2，再点图形或拖动滑块 · 读数取平均波形'
        : '底色为噪声估计窗口 · 点击波形读取游标处电位',
      choose: (j) => {
        if (manual) {
          marks[selected] = selected === 0 ? Math.max(10, Math.min(j, 40)) : Math.max(41, Math.min(j, 90));
          checked = false;
        } else cursor = j;
        showWave(r);
      },
      stats: [
        ['N1 · ms', display ? ms(n) : '—', gold],
        ['P2 · ms', display ? ms(p) : '—', gold],
        [manual ? '手动差值' : '峰峰值', display ? amp(amplitude) : '—', mint],
        ['噪声 RMS', amp(r.noise)],
      ],
    });
    put(
      'tip',
      reason
        ? '当前相减条件会改变波形，先复核伪迹再判读。'
        : !valid
          ? '该级未通过检出判据。手动标记只显示所选两点的差值，不能据此确认响应。'
          : manual
            ? checked
              ? `相对自动标记，N1 偏差 ${fmt((n - mark.n) / 100)} ms，P2 偏差 ${fmt((p - mark.p) / 100)} ms。自动峰峰值为 ${amp(mark.amp)}。`
              : '选择负谷 N1 和随后的正峰 P2。核对标记后可查看与自动峰时的差值。'
            : `${ms(cursor)} ms 处平均电位为 ${amp(mean[cursor])}。两次记录均通过本例判据。`,
    );
    const lines = [r.x, r.y, r.mark];
    report(
      site() + ' · ' + stim + ' 级重复记录',
      `两次波形相关系数 ${r.similarity.toFixed(2)}（练习下限 0.60），检出幅度下限为 ${amp(r.floor)}。表中为自动寻峰结果，未通过时仅显示候选幅度。`,
      ['记录', 'N1 · ms', 'P2 · ms', '峰峰值 · μV', '结果'],
      lines.map((m, i) => [
        ['重复 1', '重复 2', '平均波形'][i],
        valid ? ms(m.n) : '—',
        valid ? ms(m.p) : '—',
        fmt(m.amp),
        reason ? '暂不判读' : valid ? '通过' : '候选',
      ]),
      csv(
        s,
        [
          'level',
          'time_ms',
          'repeat1_uV',
          'repeat2_uV',
          'mean_uV',
          'correlation',
          'detected',
          'manual_N1_ms',
          'manual_P2_ms',
        ],
        times.map((t, j) => [
          stim,
          t,
          r.a.net[j],
          r.b.net[j],
          mean[j],
          r.similarity,
          +valid,
          manual ? times[n] : null,
          manual ? times[p] : null,
        ]),
      ),
    );
  }
  function showGrowth() {
    const g = growth(s, exclusions())!,
      fit = g.result,
      reason = quality(s);
    const eligible = g.rows.filter((r) => r.detected);
    all('level').forEach((button, i) => {
      const r = g.rows[i];
      button.disabled = !r.detected;
      button.setAttribute('aria-pressed', String(g.used.includes(r)));
      button.title = r.detected ? '切换是否纳入拟合' : '未通过判据';
    });
    btn('all-points').disabled = !eligible.length || g.used.length === eligible.length;
    const maxLevel = g.used.at(-1)?.level ?? 0;
    const end = fit ? fit.slope * (maxLevel - fit.threshold) : 0;
    const top = Math.max(60, Math.ceil(Math.max(end, ...g.rows.map((r) => r.mark.amp)) / 60) * 60);
    chart({
      title: site() + ' · 振幅增长函数',
      x: [0, 10, ...levels],
      selected: stim / 10,
      y: [0, top / 4, top / 2, top * 0.75, top],
      unit: '峰峰值 · μV',
      xLabel: '模拟刺激级',
      note: '✓ 纳入拟合　○ 手动排除　× 未通过判据 · 虚线为拟合与外推',
      series: [
        { name: '候选峰峰值', color: mint, values: [0, 0, ...g.rows.map((r) => r.mark.amp)], startAt: 2 },
      ],
      markers: g.rows.map((r, i) => ({
        index: i + 2,
        name: g.used.includes(r) ? '✓' : r.detected ? '○' : '×',
        color: r.detected ? mint : gold,
      })),
      guides: fit
        ? [
            { x1: fit.threshold, y1: 0, x2: maxLevel, y2: end, color: gold },
            { x1: fit.threshold, y1: 0, x2: fit.threshold, y2: top * 0.2, color: gold },
          ]
        : [],
      choose: (j) => {
        stim = Math.max(20, j * 10);
        resetMark();
        render();
      },
      stats: [
        ['最低检出级', reason ? '暂缓' : g.first === null ? '未检出' : String(g.first), mint],
        ['拟合点', String(g.used.length)],
        ['斜率 μV/级', fit ? fmt(fit.slope) : '—'],
        ['零振幅截距', fit ? fmt(fit.threshold) : '—', gold],
      ],
    });
    put(
      'tip',
      reason
        ? '相减条件待复核，暂停报告检出级与截距。'
        : !eligible.length
          ? '本次量程内没有通过判据的响应。不能把最高测试级当作阈值。'
          : !fit
            ? g.used.length < 3
              ? '纳入的点不足 3 个，无法外推。最低检出级仍可单独读取。'
              : '拟合斜率或截距超出本练习的有效范围，暂不报告。'
            : `最低检出级为 ${g.first}，拟合截距为 ${fmt(fit.threshold)}。前者来自模拟测点，后者由直线外推。行为 T 水平需独立评估。`,
    );
    report(
      site() + ' · 各刺激级记录',
      '点击刺激级回看同一条件下的两次记录。排除某点只影响直线拟合。振幅和噪声均以 μV 表示。',
      ['刺激级', '重复 1', '重复 2', '平均波形', '噪声 RMS', '判据下限', '相关系数', '状态'],
      g.rows.map((r) => [
        r.level,
        fmt(r.x.amp),
        fmt(r.y.amp),
        fmt(r.mark.amp),
        fmt(r.noise),
        fmt(r.floor),
        r.similarity.toFixed(2),
        reason ? '暂缓' : g.used.includes(r) ? '纳入' : r.detected ? '排除' : '未检出',
      ]),
      csv(
        s,
        [
          'level',
          'amp1_uV',
          'amp2_uV',
          'mean_trace_amp_uV',
          'noise_uV',
          'minimum_uV',
          'correlation',
          'status',
          'included',
          'lowest_detected',
          'slope',
          'intercept_level',
        ],
        g.rows.map((r) => [
          r.level,
          r.x.amp,
          r.y.amp,
          r.mark.amp,
          r.noise,
          r.floor,
          r.similarity,
          reason || (r.detected ? 'detected' : 'not_detected'),
          +g.used.includes(r),
          g.first,
          fit?.slope ?? null,
          fit?.threshold ?? null,
        ]),
      ),
      'trial',
    );
  }
  function showArtifact(r: Reading) {
    press('raw', +raw);
    for (const id of ['leak', 'mismatch'] as const) {
      input(id).value = String(s[id]);
      put(id + '-out', s[id] + '%');
    }
    const entries = r.a.trace;
    const source = entries.map((row) => row.neural);
    const residual = entries.map((row) => row.net - row.neural);
    const series = raw
      ? (['A', 'B', 'C', 'D'] as const).map((name, i) => ({
          name: ['A 探测', 'B 掩蔽＋探测', 'C 掩蔽', 'D 空白'][i],
          color: [mint, gold, violet, blue][i],
          values: entries.map((row) => row[name]),
        }))
      : [
          { name: '相减后', color: mint, values: r.a.net },
          { name: '已知神经成分', color: blue, values: source, dash: '5 4' },
          { name: '误差', color: gold, values: residual, dash: '3 3' },
        ];
    const at = entries[cursor];
    chart({
      title: site() + ' · 前向掩蔽相减',
      x: times,
      y: scale(
        series.map((t) => t.values),
        raw ? 200 : 40,
      ),
      selected: cursor,
      labels: xLabels,
      unit: '电位 · μV',
      xLabel: '时间 · ms',
      series,
      choose: (i) => {
        cursor = i;
        showArtifact(r);
      },
      note: '取重复 1 · 点击波形查看该时刻的四帧相减过程',
      stats: [
        ['游标', ms(cursor) + ' ms'],
        ['相减后', amp(at.net), mint],
        ['已知成分', amp(at.neural), blue],
        ['误差', amp(residual[cursor]), gold],
      ],
    });
    put(
      'tip',
      s.mismatch
        ? 'B 帧与 A 帧的探测伪迹不匹配，早期残差可能遮住真实波形。当前条件不报告阈值。'
        : s.leak
          ? `B 帧保留 ${s.leak}% 的探测反应，相减也会减去这部分。忽略噪声时仅剩 ${100 - s.leak}%。`
          : '理想相减消去共有伪迹，但仍有采集噪声。试着调高残留比例，观察相减波形如何改变。',
    );
    report(
      site() + ' · ' + ms(cursor) + ' ms 的四帧相减',
      `已知神经成分峰峰值为 ${amp(peaks(source).amp)}，相减后候选峰峰值为 ${amp(r.x.amp)}。表中电位单位为 μV。`,
      ['A 探测', 'B 掩蔽＋探测', 'C 掩蔽', 'D 空白', 'A − B + C − D', '误差'],
      [[at.A, at.B, at.C, at.D, at.net, residual[cursor]].map(fmt)],
      csv(
        s,
        ['level', 'time_ms', 'A_uV', 'B_uV', 'C_uV', 'D_uV', 'net_uV', 'neural_uV', 'error_uV'],
        entries.map((v, j) => [stim, times[j], v.A, v.B, v.C, v.D, v.net, v.neural, residual[j]]),
      ),
    );
  }
  function setControl(name: string, value: number, label: string) {
    const element = input(name);
    element.value = String(value);
    element.setAttribute('aria-valuetext', label);
    put(name + '-out', label);
  }
  function missingReference() {
    const message = quality(s)
      ? '先复核前向掩蔽相减条件。'
      : '本刺激级未检出可重复的 ECAP。可调整刺激级或平均次数，再核对两次波形。';
    put('plot-title', site() + ' · 暂无 ECAP 参考值');
    put('legend', '');
    put('plot-note', '');
    put('plot-description', message);
    put('why', stim + ' 级 · 无法归一化');
    put('unavailable-note', '计算这条曲线需要同一刺激级的 ECAP 参考振幅。');
    put('tip', message);
    el('readings').hidden = true;
    svg.style.display = 'none';
    el('unavailable').hidden = false;
    put('inspect', '查看 ECAP 波形 →');
    report('暂无可用的曲线', '没有可靠的参考振幅，暂不计算归一化响应。', [], [], '');
  }
  function showRecovery() {
    const { mpi, tau } = extra;
    const interval = intervals[mpi];
    setControl('mpi', mpi, interval.toFixed(2) + ' ms');
    setControl('tau', tau, tau.toFixed(1) + ' ms');
    el('probe-pulse').setAttribute('transform', 'translate(' + interval * 48 + ' 0)');
    const data = recovery(s, stim, tau);
    if (!data) return missingReference();
    const { amplitude, rows, half } = data;
    const point = rows[mpi],
      last = intervals[intervals.length - 1];
    chart({
      title: site() + ' · 神经恢复曲线',
      unit: '恢复比例 · %',
      xLabel: '间隔 · ms',
      x: intervals,
      labels: [0.3, 1, 2, 3, 4, 5, 6],
      y: [0, 25, 50, 75, 100],
      selected: mpi,
      series: [
        {
          name: '当前 τ ' + tau.toFixed(1) + ' ms',
          color: mint,
          values: rows.map((r) => 100 * r.ratio),
          dots: true,
        },
        {
          name: '参考 τ ' + referenceTau + ' ms',
          color: violet,
          values: rows.map((r) => 100 * r.standard),
          dash: '5 4',
        },
      ],
      guides: [
        { x1: intervals[0], y1: 50, x2: last, y2: 50, color: gold },
        { x1: half, y1: 0, x2: half, y2: 50, color: gold },
      ],
      choose: (i) => {
        extra.mpi = i;
        render();
      },
      note: '金色虚线标出半恢复时间 · 点选曲线查看各间隔下的探测反应',
      stats: [
        ['脉冲间隔', interval.toFixed(2) + ' ms'],
        ['恢复比例', (point.ratio * 100).toFixed(1) + '%', mint],
        ['探测振幅', amp(point.amp)],
        ['半恢复时间', half.toFixed(2) + ' ms', gold],
      ],
    });
    put(
      'tip',
      interval <= t0
        ? '间隔还没有超过模型设定的起始时间 0.35 ms，探测反应为零。'
        : tau === referenceTau
          ? '当前曲线与参考曲线重合。保持脉冲间隔不变，将 τ 调到 1.8 ms，比较探测振幅和半恢复时间。'
          : `起始时间固定为 ${t0} ms。τ 从 ${referenceTau} 变为 ${tau} ms 时，半恢复时间从 ${(t0 + referenceTau * Math.LN2).toFixed(2)} 变为 ${half.toFixed(2)} ms。`,
    );
    report(
      site() + ' · 双脉冲恢复记录',
      `以 ${stim} 级 ECAP 的 ${amp(amplitude)} 为充分恢复参考。点选间隔查看模型值。`,
      ['间隔 · ms', '恢复比例 · %', '探测振幅 · μV', '参考曲线 · %', '相差 · 百分点'],
      rows.map((r) => [
        r.mpi.toFixed(2),
        fmt(r.ratio * 100),
        fmt(r.amp),
        fmt(r.standard * 100),
        fmt((r.ratio - r.standard) * 100),
      ]),
      csv(
        s,
        [
          'level',
          't0_ms',
          'tau_ms',
          'interval_ms',
          'full_amplitude_uV',
          'recovered_percent',
          'probe_uV',
          'reference_tau_ms',
          'reference_percent',
          'half_ms',
        ],
        rows.map((r) => [
          stim,
          t0,
          tau,
          r.mpi,
          amplitude,
          r.ratio * 100,
          r.amp,
          referenceTau,
          r.standard * 100,
          half,
        ]),
      ),
      'mpi',
    );
  }
  function showSpread() {
    const { masker, sigma } = extra;
    setControl('masker', masker + 1, electrode(masker));
    setControl('sigma', sigma, sigma.toFixed(1) + ' 个电极间距');
    put('fixed-probe', site());
    const data = spread(s, stim, sigma);
    if (!data) return missingReference();
    const { amplitude, rows, left, right, width } = data;
    const selected = rows[masker];
    const missing = rows.filter((r) => r.ratio === null).map((r) => r.index);
    const number = (n: number | null) => (n === null ? '—' : fmt(n));
    const percent = (v: number | null) => (v === null ? '—' : fmt(v * 100) + '%');
    chart({
      title: site() + ' · 空间扩散函数',
      unit: '相对重叠 · %',
      xLabel: '掩蔽电极',
      x: indices.map((i) => i + 1),
      format: (v) => 'E' + v,
      y: [0, 25, 50, 75, 100],
      selected: masker,
      series: [
        {
          name: '模拟掩蔽响应 · 探测电极固定在 ' + site(),
          color: mint,
          values: rows.map((r) => 100 * (r.ratio ?? 0)),
          missing,
          dots: true,
        },
      ],
      guides: [
        { x1: 1, y1: 50, x2: indices.length, y2: 50, color: gold },
        ...[left, right].flatMap((x) => (x === null ? [] : [{ x1: x, y1: 0, x2: x, y2: 50, color: gold }])),
      ],
      choose: (i) => {
        extra.masker = i;
        render();
      },
      note: '点选曲线移动掩蔽电极 · 虚线为半高及交点，待复核电极留空',
      stats: [
        ['掩蔽电极', electrode(masker)],
        ['相对重叠', percent(selected.ratio), mint],
        ['模拟振幅', selected.amp === null ? '—' : amp(selected.amp)],
        ['半高全宽', number(width), gold],
      ],
    });
    put(
      'tip',
      selected.ratio === null
        ? '这个掩蔽电极的阻抗待复核，未代入零值。可切换到参考阵列查看完整曲线。'
        : width === null
          ? '半高位置受阵列边界或缺测点限制，无法得到两个交点。试试参考阵列的 E6。'
          : `曲线在两条竖虚线处达到峰值的一半，宽度约为 ${number(width)} 个电极间距。调节 σ，观察两个交点如何移动。`,
    );
    report(
      site() + ' · 空间掩蔽记录',
      `固定探测电极，以 ${amp(amplitude)} 为参考。选择下表的掩蔽电极，探测位置保持不变。`,
      ['掩蔽电极', '相隔电极间距', '相对重叠', '模拟振幅 · μV', '状态'],
      rows.map((r) => [
        electrode(r.index),
        r.separation,
        percent(r.ratio),
        number(r.amp),
        r.ratio === null ? '阻抗待复核' : r.index === s.site ? '同位参考' : '可用',
      ]),
      csv(
        s,
        [
          'level',
          'sigma_contacts',
          'masker',
          'distance_contacts',
          'overlap_percent',
          'amplitude_uV',
          'available',
          'left_contact',
          'right_contact',
          'fwhm_contacts',
        ],
        rows.map((r) => [
          stim,
          sigma,
          electrode(r.index),
          r.separation,
          r.ratio === null ? null : r.ratio * 100,
          r.amp,
          +(r.ratio !== null),
          left,
          right,
          width,
        ]),
      ),
      'masker',
    );
  }
  function showBrain() {
    const { count, delay, zoom } = extra;
    const start = zoom ? zoomStart : 0;
    const cursor = (extra.brainCursor = Math.max(start, extra.brainCursor));
    const { a, b, mean, early, late, gap } = eabr(s, stim, count, delay)!;
    const peaks = [early, late];
    press('zoom', Number(zoom));
    press('count', count);
    setControl('delay', delay, delay.toFixed(1) + ' ms');
    input('brain-cursor').min = String(brainTimes[start]);
    input('brain-cursor').value = String(brainTimes[cursor]);
    put('brain-at', brainTimes[cursor].toFixed(2) + ' ms');
    const series = [
      { name: '平均', color: mint, values: mean.slice(start) },
      { name: '重复 1', color: blue, values: a.slice(start), dash: '4 4' },
      { name: '重复 2', color: violet, values: b.slice(start), dash: '4 4' },
    ];
    const max =
      Math.ceil(Math.max(...series.flatMap((v) => v.values.map(Math.abs))) * (zoom ? 5 : 1)) / (zoom ? 5 : 1);
    const tick = (v: number) => +v.toFixed(2);
    const latency = (v: number | undefined) => (v === undefined ? '—' : v.toFixed(2) + ' ms');
    chart({
      title: site() + ' · eABR',
      x: brainTimes.slice(start),
      labels: zoom ? [1.2, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8],
      unit: '头皮电位 · μV',
      xLabel: '时间 · ms',
      selected: cursor - start,
      y: [-max, tick(-max / 2), 0, tick(max / 2), max],
      series,
      markers: peaks.flatMap((p) =>
        p.mark ? [{ index: p.mark.index - start, name: p.label, color: gold }] : [],
      ),
      window: zoom ? undefined : [0, brainTimes[zoomStart]],
      choose: (i) => {
        extra.brainCursor = i + start;
        render();
      },
      note: zoom
        ? '放大 1.20–8.00 ms · 点击波形读取平均电位'
        : '底色标出刺激伪迹所在的早段 · 点击波形读取平均电位',
      stats: [
        ['eIII', latency(early.mark?.time), mint],
        ['eV', latency(late.mark?.time), mint],
        ['峰间期', latency(gap ?? undefined), gold],
        ['游标电位', mean[cursor].toFixed(2) + ' μV'],
      ],
    });
    put(
      'tip',
      !zoom
        ? '全程记录保留较大的早期刺激伪迹。切换到放大晚段，比较同一记录的两次波形。'
        : gap === null
          ? '两峰未能同时通过重复性与振幅判据，暂不计算峰间期。可调整刺激级或平均次数，观察哪些峰可重复。'
          : `eIII 到 eV 相隔 ${latency(gap)}。后移参数只作用于 eV。eABR 单独生成，不沿用 ECAP 的检出结果。`,
    );
    report(
      site() + ' · 脑干反应重复记录',
      '表中显示候选正峰。两次波形都通过练习判据才标出平均峰时。CSV 保留完整 0–8 ms 记录。',
      [
        '成分',
        '窗口 · ms',
        '峰时 1 · ms',
        '峰时 2 · ms',
        '峰值 1 · μV',
        '峰值 2 · μV',
        '相关系数',
        '平均峰时 · ms',
        '结果',
      ],
      peaks.map((p) => [
        p.label,
        p.start + '–' + p.end,
        p.x.time.toFixed(2),
        p.y.time.toFixed(2),
        p.x.amplitude.toFixed(3),
        p.y.amplitude.toFixed(3),
        p.similarity.toFixed(2),
        p.mark?.time.toFixed(2) ?? '—',
        p.mark ? '通过' : '未通过',
      ]),
      csv(
        { scenario: s.scenario, site: s.site, repeat: s.repeat, averages: count },
        [
          'level',
          'eV_shift_ms',
          'time_ms',
          'repeat1_uV',
          'repeat2_uV',
          'mean_uV',
          'eIII_ms',
          'eV_ms',
          'interpeak_ms',
          'eIII_correlation',
          'eV_correlation',
        ],
        brainTimes.map((t, i) => [
          stim,
          delay,
          t,
          a[i],
          b[i],
          mean[i],
          early.mark?.time ?? null,
          late.mark?.time ?? null,
          gap,
          early.similarity,
          late.similarity,
        ]),
      ),
    );
  }
  function render() {
    const r = current(),
      blocked = r.blocked && view !== 'impedance';
    scenario.value = String(s.scenario);
    all('page').forEach((a) =>
      a.dataset.page === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'),
    );
    all('show').forEach((node) => (node.hidden = !node.dataset.show!.split(' ').includes(view) || blocked));
    all('site').forEach((b, i) => {
      const flag = impedance(s.scenario, i, s.repeat).blocked;
      b.textContent = electrode(i) + (flag ? ' !' : '');
      b.classList.toggle('flag', flag);
    });
    press('site', s.site);
    press('avg', s.averages);
    put('site', site() + ' · ' + fmt(r.value) + ' kΩ');
    put('status', r.status);
    el('status').className = 'chip ' + (r.blocked ? 'over' : 'ok');
    input('strength').value = String(stim);
    put('stimulus', stim);
    el('analysis').hidden = blocked || view === 'impedance';
    el('unavailable').hidden = !blocked;
    svg.style.display = blocked ? 'none' : '';
    el('readings').hidden = blocked;
    el('fix').hidden =
      blocked || view === 'artifact' || view === 'impedance' || view === 'eabr' || !quality(s);
    put('inspect', '查看阻抗记录 →');
    const map = link.program?.sites[s.site];
    put(
      'map-caption',
      map
        ? `带入方案 B · ${site()} · ${map.on ? '启用' : '停用'}　T ${map.t}　C ${map.c}　动态范围 ${map.c - map.t}`
        : site() + ' · 可从调机室带入教学方案 B',
    );
    for (const key of ['map-link', 'compare-map']) {
      const a = el(key) as HTMLAnchorElement;
      a.search = ciQuery(s.site, link.program, visit?.id, s.repeat);
    }
    put('compare-map', '在调机室对照 ' + site() + ' ↗');
    const next: Record<Page, string> = {
      impedance: '查看 ECAP →',
      ecap: '查看增长曲线 →',
      growth: '回看 ' + stim + ' 级波形 →',
      artifact: '对照双次波形 →',
      recovery: '对照空间扩散 →',
      soe: '对照 eABR →',
      eabr: '对照 ECAP →',
    };
    put('next', r.blocked ? (view === 'impedance' ? '查看 E6 波形 →' : '改看 E6 →') : next[view]);
    if (blocked) showBlocked();
    else if (view === 'impedance') showImpedance();
    else if (view === 'growth') showGrowth();
    else if (view === 'ecap') showWave(measure(s, stim)!);
    else if (view === 'recovery') showRecovery();
    else if (view === 'soe') showSpread();
    else if (view === 'eabr') showBrain();
    else showArtifact(measure(s, stim)!);
  }
  function navigate() {
    view = pages.find(([key]) => location.hash === '#' + key)?.[0] ?? 'impedance';
    render();
  }
  window.addEventListener('hashchange', navigate);
  scenario.onchange = () => {
    reset(Number(scenario.value));
    render();
  };
  btn('reset').onclick = () => {
    reset(s.scenario, s.site);
    render();
  };
  bind('site', changeSite);
  btn('repeat').onclick = () => {
    s.repeat = true;
    render();
  };
  btn('flagged').onclick = () => {
    const options = indices.filter((i) => impedance(s.scenario, i, s.repeat).blocked);
    if (options.length) changeSite(options.find((i) => i > s.site) ?? options[0]);
  };
  btn('inspect').onclick = () => go(current().blocked ? 'impedance' : 'ecap');
  btn('next').onclick = () => {
    if (current().blocked && view !== 'impedance') return changeSite(5);
    if (current().blocked) {
      s.site = 5;
      extra.masker = 5;
      resetMark();
      go('ecap');
    } else go(view === 'ecap' ? 'growth' : view === 'recovery' ? 'soe' : view === 'soe' ? 'eabr' : 'ecap');
  };
  btn('fix').onclick = () => go('artifact');
  input('strength').oninput = () => {
    stim = +input('strength').value;
    resetMark();
    render();
  };
  bind('avg', (value) => {
    s.averages = value;
    resetMark();
    render();
  });
  bind('manual', (v) => {
    manual = !!v;
    checked = false;
    render();
  });
  bind('peak', (v) => {
    selected = v;
    manual = true;
    render();
  });
  marks.forEach(
    (_, i) =>
      (input('manual' + i).oninput = () => {
        selected = i;
        marks[i] = +input('manual' + i).value;
        checked = false;
        render();
      }),
  );
  btn('peak-reset').onclick = () => {
    resetMark();
    render();
  };
  btn('compare-peaks').onclick = () => {
    checked = true;
    render();
  };
  bind('level', (v) => {
    const before = exclusions();
    omit.set(key(), before.includes(v) ? before.filter((n) => n !== v) : [...before, v]);
    render();
  });
  btn('all-points').onclick = () => {
    omit.delete(key());
    render();
  };
  bind('raw', (v) => {
    raw = !!v;
    render();
  });
  for (const id of ['leak', 'mismatch'] as const)
    input(id).oninput = () => {
      s[id] = +input(id).value;
      checked = false;
      render();
    };
  btn('clean').onclick = () => {
    s.leak = s.mismatch = 0;
    raw = false;
    resetMark();
    render();
  };
  for (const id of ['mpi', 'tau', 'sigma', 'masker', 'delay'] as const) {
    input(id).oninput = () => {
      extra[id] = input(id).valueAsNumber - (id === 'masker' ? 1 : 0);
      render();
    };
  }
  bind('count', (n) => {
    extra.count = n;
    render();
  });
  bind('zoom', (v) => {
    extra.zoom = !!v;
    render();
  });
  input('brain-cursor').oninput = () => {
    extra.brainCursor = Math.round(input('brain-cursor').valueAsNumber * 50);
    render();
  };
  bind('task', (i) => {
    const [, , target, index] = tasks[i];
    reset(target === 'soe' ? 1 : 0, index);
    if (i === 1) manual = true;
    if (i === 3) s.leak = 60;
    go(target);
  });
  btn('download').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\uFEFF', file], { type: 'text/csv;charset=utf-8' }));
    a.download = 'ci-objective-' + site() + '-' + view + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  navigate();
}
