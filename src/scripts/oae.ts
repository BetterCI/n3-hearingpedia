import { createChart, mint, blue, gold } from './real-ear-plot';
import {
  criterion,
  detected,
  dpgram,
  ears,
  limits,
  methods,
  primaries,
  standardDP,
  standardTE,
  sumOfSources,
  times,
  transient,
  measure,
  bilateral,
  recordKey,
  encodeOAE,
  report,
  type Band,
  type Setup,
  type RecordOAE,
  type Method,
} from '../lib/oae';
import { createQuiz } from './oae-quiz';
import { loadReference } from './oae-reference';

const el = (id: string) => document.getElementById(id)!;
const put = (id: string, value: string) => (el(id).textContent = value);
const input = (id: string) => el(id) as HTMLInputElement;
const num = (v: number) => String(+v.toFixed(1)).replace('-', '−');
const pct = (v: number) => num(100 * v) + '%';
const khz = (hz: number) => hz / 1000 + ' kHz';
const signed = (v: number) => (v > 0 ? '+' : '') + num(v) + ' dB';
function save(data: string, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff', data], { type: 'text/csv;charset=utf-8' }));
  a.download = 'OAE-' + name + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function slider(id: string, value: number, label: string) {
  input(id).value = String(value);
  input(id).setAttribute('aria-valuetext', label);
  document.querySelector('output[for="' + id + '"]')!.textContent = label;
}
function pressed(attr: string, value: string | number) {
  document
    .querySelectorAll<HTMLElement>('#oae [data-' + attr + ']')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-' + attr) === String(value))));
}
type Select = (i: number) => void;
export function initOAE() {
  const root = el('oae');
  const render = createChart(root.querySelector<SVGSVGElement>('#rem-plot')!);
  let view = 'dp';
  const dp = { ...standardDP },
    te = { ...standardTE };
  let dpIndex = 1,
    teIndex = -1,
    axis = 'f2',
    trace = 'mean',
    timeIndex = 168;
  const log: RecordOAE[] = [];
  const referenceEar = loadReference();
  let setup: Setup = { example: 0, method: 'dp', ear: referenceEar ?? 0, stable: true, count: 64, noise: 0 };
  const settings = new Map<string, Setup>();
  let timer: number | undefined,
    scanIndex = 1;
  const conditions = () => (view === 'screen' ? setup : view === 'te' ? te : dp);
  let hideSnr = false;

  function spectrum(
    rows: Band[],
    selected: number,
    title: string,
    note: string,
    choose?: Select,
    byDP = false,
    endAt = rows.length,
    method: Method = 'dp',
  ) {
    const x = rows.map((r) => (byDP ? primaries(r.hz, dp.ratio).dp : r.hz) / 1000);
    const b = rows[selected],
      read = selected < endAt;
    const levels = rows.slice(0, endAt).flatMap((r) => [r.response, r.floor]);
    const bottom = Math.min(-20, Math.floor((Math.min(...levels) - 1) / 5) * 5);
    const top = Math.max(5, Math.ceil((Math.max(...levels) + 1) / 5) * 5);
    const step = top - bottom > 40 ? 10 : 5;
    const y = Array.from({ length: Math.ceil((top - bottom) / step) + 1 }, (_, i) => bottom + i * step);
    const band = method === 'dp' ? '第二原音 f₂' : '中心频率';
    put(
      'cursor',
      read
        ? byDP
          ? 'f₂ = ' + b.hz + ' Hz'
          : method === 'dp'
            ? 'SNR = 响应级 − 噪声底'
            : '各带独立计算'
        : '等待采集',
    );
    render({
      title,
      note,
      unit: 'dB SPL',
      xLabel: (byDP ? '2f₁−f₂' : band) + ' (kHz)',
      x,
      log: true,
      format: (v) => String(+v.toFixed(2)),
      y,
      selected,
      choose,
      series: [
        { name: '响应级', values: rows.map((v) => v.response), color: mint, endAt },
        { name: '噪声底', values: rows.map((v) => v.floor), color: gold, dash: '6 5', endAt },
      ],
      guides: read ? [{ x1: x[selected], x2: x[selected], y1: b.floor, y2: b.response, color: blue }] : [],
      stats: [
        [byDP ? '提取频率' : band, byDP ? Math.round(x[selected] * 1000) + ' Hz' : khz(b.hz)],
        ['响应级', read ? num(b.response) + ' dB SPL' : '—', mint],
        ['噪声底', read ? num(b.floor) + ' dB SPL' : '—', gold],
        ['信噪比', hideSnr ? '待计算' : read ? num(b.snr) + ' dB' : '—', blue],
      ],
    });
  }
  function wave(
    signal: ReturnType<typeof transient>['full'],
    p: typeof te,
    buffers: boolean,
    selected: number,
    choose?: Select,
  ) {
    const series = buffers
      ? [
          { name: '记录 A', values: signal.a, color: mint },
          { name: '记录 B', values: signal.b, color: blue },
        ]
      : [
          { name: '平均 (A + B) / 2', values: signal.mean, color: mint },
          { name: '差分 (A − B) / 2', values: signal.difference, color: gold },
        ];
    const peak = Math.ceil(Math.max(...series.flatMap((s) => s.values.map(Math.abs))) / 40) * 20;
    const band = signal.hz ? khz(signal.hz) : '全频';
    put(
      'cursor',
      num(times[selected]) + ' ms · ' + series.map((s) => num(s.values[selected])).join(' / ') + ' μPa',
    );
    render({
      title: '瞬态诱发耳声发射',
      note: band + ' · 分析窗 ' + p.start + '–' + p.end + ' ms',
      unit: 'μPa',
      xLabel: '刺激后时间 (ms)',
      x: times,
      labels: [0, 4, 8, 12, 16],
      y: [-2 * peak, -peak, 0, peak, 2 * peak],
      window: [p.start, p.end],
      selected,
      series,
      choose,
      stats: [
        ['响应级', num(signal.response) + ' dB SPL', mint],
        ['噪声底', num(signal.floor) + ' dB SPL', gold],
        ['信噪比', num(signal.snr) + ' dB'],
        ['重复性', pct(signal.correlation), blue],
      ],
    });
  }

  function table(rows: Band[], method: Method, selected: number, choose: Select, record?: RecordOAE) {
    const isDP = method === 'dp';
    put(
      'table-title',
      record
        ? methods[method] + ' · ' + ears[record.setup.ear] + '最近一次记录'
        : isDP
          ? '频点明细'
          : '分频带结果',
    );
    put(
      'table-guide',
      '点击频率查看图中对应' + (isDP ? '频点' : '频带') + '。响应级与噪声底的单位为 dB SPL。',
    );
    const columns = [
      isDP ? 'f₂ (kHz)' : '频带 (kHz)',
      '响应级',
      '噪声底',
      'SNR (dB)',
      ...(!isDP ? ['重复性'] : []),
      ...(record ? ['频带判定'] : []),
    ];
    el('bands').innerHTML =
      '<thead><tr>' +
      columns.map((c) => `<th scope="col">${c}</th>`).join('') +
      '</tr></thead><tbody>' +
      rows
        .map(
          (r, i) =>
            `<tr><th scope="row"><button data-row="${i}" aria-pressed="${i === selected}">${r.hz / 1000}</button></th>
      <td>${num(r.response)}</td><td>${num(r.floor)}</td><td>${num(r.snr)}</td>
      ${isDP ? '' : '<td>' + pct(r.correlation!) + '</td>'}
      ${record ? '<td>' + (!record.quality ? '待复测' : detected(r) ? '达标' : '不足') + '</td>' : ''}</tr>`,
        )
        .join('') +
      '</tbody>';
    el('bands')
      .querySelectorAll<HTMLButtonElement>('button')
      .forEach(
        (b, i) =>
          (b.onclick = () => {
            choose(i);
            el('bands')
              .querySelector<HTMLButtonElement>('[data-row="' + i + '"]')
              ?.focus({ preventScroll: true });
          }),
      );
    put(
      'table-note',
      record
        ? '仅对质量合格的记录判读。按原始值计算，表中保留至多一位小数。'
        : isDP
          ? '各点沿用词条图 4 的原始数据，频率比只影响提取位置。'
          : '重复性为分析窗内 A 与 B 的相关系数。全频结果由波形相加后重新计算。',
    );
    put('export', record ? '导出本耳 CSV ↓' : isDP ? '导出频点 CSV ↓' : '导出频带 CSV ↓');
    el('export').onclick = () => {
      if (record) return save(report([record]), methods[method] + '-' + (record.setup.ear ? 'L' : 'R'));
      const header = isDP ? 'f2_Hz,f1_Hz,dp_Hz,ratio,phase_deg' : 'band_Hz,start_ms,end_ms,correlation';
      const data = rows.map((r) => {
        const f = primaries(r.hz, dp.ratio);
        const meta = isDP
          ? [r.hz, f.f1.toFixed(2), f.dp.toFixed(2), dp.ratio, dp.phase]
          : [r.hz, te.start, te.end, r.correlation!.toFixed(5)];
        return [
          ...meta,
          conditions().noise,
          conditions().count,
          r.response.toFixed(4),
          r.floor.toFixed(4),
          r.snr.toFixed(4),
        ].join(',');
      });
      save(
        [header + ',noise_change_dB,averages,response_dBSPL,noise_dBSPL,snr_dB', ...data].join('\r\n'),
        methods[method],
      );
    };
  }
  function drawDP() {
    const rows = dpgram(dp),
      row = rows[dpIndex];
    const pick = (i: number) => {
      dpIndex = i;
      drawDP();
    };
    spectrum(
      rows,
      dpIndex,
      '畸变产物耳声发射',
      axis === 'dp' ? '按畸变产物频率标点' : '按第二原音频率标点',
      pick,
      axis === 'dp',
    );
    pressed('band', dpIndex);
    pressed('axis', axis);
    put('selected-dp', khz(row.hz));
    put('f1', Math.round(row.f1) + ' Hz');
    put('f2', row.f2 + ' Hz');
    put('dp-hz', Math.round(row.dp) + ' Hz');
    slider('ratio', dp.ratio, dp.ratio.toFixed(2));
    slider('phase', dp.phase, dp.phase + '°');
    const hint = dp.phase
      ? `两源合成幅度由 1.80 变为 ${sumOfSources(dp.phase).toFixed(2)}，各频点的响应级随之降低。`
      : dp.ratio !== standardDP.ratio
        ? '频率比改变了提取位置，本练习保持响应级不变。'
        : dp.noise || dp.count !== 64
          ? '比较图中两条线的间距。背景噪声与平均次数只改变这里的噪声底。'
          : dpIndex === 4
            ? '这个点的差值比 1.5 kHz 处小。仅凭一个低谷不能推断原因。'
            : '试着选 4 kHz，比较两个频点的信噪比。';
    put('feedback', `${khz(row.hz)} 的信噪比为 ${num(row.snr)} dB。${hint}`);
    table(rows, 'dp', dpIndex, pick);
  }
  function drawTE() {
    const { components, full } = transient(te),
      signal = components[teIndex] ?? full;
    const draw = () =>
      wave(signal, te, trace === 'buffers', timeIndex, (i) => {
        timeIndex = i;
        draw();
      });
    draw();
    pressed('trace', trace);
    pressed('te-band', teIndex);
    put('selected-te', signal.hz ? khz(signal.hz) : '全频');
    slider('start', te.start, te.start + ' ms');
    slider('end', te.end, te.end + ' ms');
    put(
      'feedback',
      `窗内 A、B 的重复性为 ${pct(signal.correlation)}。${trace === 'buffers' ? '切换到平均与差分，观察两组共有的响应如何在差分中抵消。' : '保持分析窗不变，比较 64 次和 256 次平均的噪声底。'}`,
    );
    table(components, 'te', teIndex, (i) => {
      teIndex = i;
      drawTE();
    });
  }

  function switchSetup(change: Partial<Setup>) {
    settings.set(recordKey(setup), setup);
    const next = { ...setup, ...change, stable: true, count: 64, noise: 0 };
    setup = settings.get(recordKey(next)) ?? next;
    scanIndex = 1;
  }
  function drawScreen() {
    const { method, ear, example, stable, count, noise } = setup;
    const history = log.filter((r) => r.setup.example === example && r.setup.method === method);
    el('tymp-reference').hidden = ear !== referenceEar;
    const latest = ears.map((_, i) => history.filter((r) => r.setup.ear === i).at(-1));
    const last = latest[ear],
      saved = last?.setup;
    const current =
      saved && saved.stable === stable && saved.count === count && saved.noise === noise ? last : undefined;
    const name = methods[method] + ' · ' + ears[ear];
    const preview = current ?? measure(setup);
    const total = preview.rows.length;
    pressed('ear', ear);
    pressed('side', ear);
    pressed('method', method);
    input('example').value = String(example);
    input('fit').value = stable ? 'stable' : 'loose';
    put(
      'protocol',
      `${method === 'dp' ? '频率比 1.20' : '分析窗 2–18 ms'} · 共 ${total} 个频带。先检查记录质量，再判断是否有至少 ${limits[method]} 个频带达标。`,
    );
    put(
      'rule',
      `教学规则　探头稳定且至少 ${limits[method]} 带噪声底 ≤ ${num(criterion.floor)} dB SPL 才判读。响应级 ≥ ${num(criterion.response)} dB SPL 且 SNR ≥ ${criterion.snr} dB 记为达标。仅汇总本例用 ${methods[method]} 完成的左右耳最新记录。`,
    );
    put('decision', bilateral(latest));
    input('download-all').disabled = !history.length;
    el('download-all').onclick = () => save(report(history), 'case-' + (example + 1) + '-' + methods[method]);
    latest.forEach((r, i) => {
      const card = root.querySelector<HTMLElement>('[data-side="' + i + '"]')!;
      card.querySelector('strong')!.textContent = r ? r.verdict : '待采集';
      card.querySelector('small')!.textContent = r
        ? `${r.setup.stable ? '探头稳定' : '探头不稳'} · ${signed(r.setup.noise)} · ${r.setup.count} 次 · ${r.quality ? '达标 ' + r.hits + '/' + total : '需复测'}`
        : '选择此耳后开始采集';
    });
    el('details').hidden = !current;
    const link = el('to-abr') as HTMLAnchorElement;
    link.hidden = !current;
    if (current) {
      link.search = '?oae=' + encodeOAE(current.setup);
      link.textContent = '带着' + ears[ear] + ' ' + methods[method] + ' 记录练习 ABR ↗';
    }
    put('scan-status', current ? '采集完成' : last ? '条件已变更' : '待采集');
    put('collect', last ? '重新采集' : '开始采集');
    const pick = (i: number) => {
      scanIndex = i;
      drawScreen();
    };
    spectrum(
      preview.rows,
      scanIndex,
      name,
      current ? `噪声底合格 ${current.quiet}/${total} 带` : '开始采集后逐带显示结果',
      current ? pick : undefined,
      false,
      current ? total : 0,
      method,
    );
    if (current) {
      table(current.rows, method, scanIndex, pick, current);
      put('feedback', current.verdict + '。' + current.reason);
    } else {
      put(
        'feedback',
        last
          ? '尚未按新条件采集。下方双耳汇总保留上次完成的结果。'
          : !stable
            ? '探头不稳定。可以先采集一遍，然后恢复稳定状态再比较两次记录。'
            : '先采集' + ears[ear] + '，再切换到' + ears[1 - ear] + '。每只耳朵可以单独调整探头和噪声条件。',
      );
    }
  }
  function lock(busy: boolean) {
    root
      .querySelectorAll<HTMLInputElement>(
        '.settings :is([data-show="screen"],#conditions) :is(input,button,select):not(#collect),[data-side]',
      )
      .forEach((b) => (b.disabled = busy));
    el('progress').hidden = !busy;
  }
  function stop() {
    window.clearInterval(timer);
    timer = undefined;
    lock(false);
  }
  el('collect').onclick = () => {
    if (timer !== undefined) {
      stop();
      drawScreen();
      put('feedback', '已取消采集。本次没有写入记录。');
      return;
    }
    const result = measure(setup),
      total = result.rows.length;
    const progress = el('progress') as HTMLProgressElement;
    let done = 0;
    const tick = () => {
      progress.value = ++done;
      if (done === total) {
        stop();
        log.push(result);
        drawScreen();
        return;
      }
      spectrum(
        result.rows,
        done - 1,
        methods[setup.method] + ' · ' + ears[setup.ear],
        '正在逐带采集',
        undefined,
        false,
        done,
        setup.method,
      );
      put('scan-status', `采集中 · ${done} / ${total}`);
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      log.push(result);
      drawScreen();
      return;
    }
    lock(true);
    el('to-abr').hidden = true;
    progress.max = total;
    progress.value = 0;
    el('details').hidden = true;
    put('collect', '停止采集');
    put('feedback', '本次完成后将更新双耳记录，中途停止会保留上次的结果。');
    tick();
    timer = window.setInterval(tick, 260);
  };
  const drawQuiz = createQuiz((kind, index) => {
    hideSnr = kind === 'snr';
    if (kind === 'te') wave(transient(standardTE).full, standardTE, false, 168);
    else if (kind === 'screen') {
      const r = measure({ example: 0, method: 'dp', ear: 0, stable: false, count: 256, noise: 0 });
      spectrum(r.rows, index, '右耳 · DPOAE', '探头不稳 · 256 次平均');
    } else {
      const phase = kind === 'phase' ? 180 : 0;
      spectrum(
        dpgram({ ...standardDP, phase }),
        index,
        '畸变产物耳声发射',
        `频率比 1.20 · 两源相位差 ${phase}°`,
      );
    }
  });
  function update() {
    hideSnr = false;
    el('details').hidden = view === 'quiz';
    el('conditions').hidden = el('feedback').hidden = view === 'quiz';
    el('review').hidden = true;
    if (view === 'quiz') {
      drawQuiz();
      return;
    }
    const p = conditions();
    slider('noise', p.noise, signed(p.noise));
    pressed('avg', p.count);
    put('count', p.count + ' 次');
    if (view === 'dp') drawDP();
    else if (view === 'te') drawTE();
    else drawScreen();
  }
  function navigate() {
    if (timer !== undefined) stop();
    const hash = location.hash.slice(1);
    view = ['dp', 'te', 'screen', 'quiz'].includes(hash) ? hash : 'dp';
    root.querySelectorAll<HTMLElement>('[data-show]').forEach((b) => (b.hidden = b.dataset.show !== view));
    root.querySelectorAll<HTMLElement>('[data-page]').forEach((b) => {
      if (b.dataset.page === view) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    update();
  }
  function bind(attr: string, fn: (value: string) => void) {
    root.querySelectorAll<HTMLButtonElement>('[data-' + attr + ']').forEach(
      (b) =>
        (b.onclick = () => {
          fn(b.getAttribute('data-' + attr)!);
          update();
        }),
    );
  }
  bind('axis', (v) => (axis = v));
  bind('trace', (v) => (trace = v));
  bind('band', (v) => (dpIndex = Number(v)));
  bind('te-band', (v) => (teIndex = Number(v)));
  bind('avg', (v) => (conditions().count = Number(v)));
  bind('ear', (v) => switchSetup({ ear: Number(v) }));
  bind('side', (v) => switchSetup({ ear: Number(v) }));
  bind('method', (v) => switchSetup({ method: v as Method }));
  for (const id of ['ratio', 'phase', 'start', 'end', 'noise'] as const) {
    input(id).oninput = () => {
      const value = input(id).valueAsNumber;
      if (id === 'ratio' || id === 'phase') dp[id] = value;
      else if (id === 'noise') conditions().noise = value;
      else te[id] = value;
      update();
    };
  }
  input('example').onchange = () => {
    switchSetup({ example: Number(input('example').value) });
    update();
  };
  input('fit').onchange = () => {
    setup.stable = input('fit').value === 'stable';
    update();
  };
  el('dp-reset').onclick = () => {
    Object.assign(dp, standardDP);
    axis = 'f2';
    dpIndex = 1;
    update();
  };
  el('te-reset').onclick = () => {
    Object.assign(te, standardTE);
    trace = 'mean';
    teIndex = -1;
    timeIndex = 168;
    update();
  };
  el('screen-reset').onclick = () => {
    Object.assign(setup, { stable: true, count: 64, noise: 0 });
    update();
  };
  window.addEventListener('hashchange', navigate);
  navigate();
}
