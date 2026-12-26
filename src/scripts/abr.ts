import {
  arrivals,
  attemptsCSV,
  bracket,
  decisions,
  defaultRun,
  ears,
  example,
  judge,
  latest,
  levels,
  marks,
  metrics,
  polarity,
  response,
  stimuli,
  times,
  type Attempt,
  type Picks,
} from '../lib/abr';
import { decodeOAE, methods } from '../lib/oae';
import { createChart, mint, gold, blue, violet, type Trace } from './real-ear-plot';
import { createChallenge } from './abr-quiz';

const get = (id: string) => document.getElementById(id)!;
const input = (id: string) => get(id) as HTMLInputElement;
const put = (id: string, label: string) => (get(id).textContent = label);
const fixed = (v: number, digits = 2) => v.toFixed(digits).replace('-', '−');
const ms = (v: number | null) => (v === null ? '—' : fixed(v) + ' ms');
const uv = (v: number | null) => (v === null ? '—' : fixed(v, 3) + ' μV');
const group = (name: string) => document.querySelectorAll<HTMLButtonElement>('#abr [data-' + name + ']');
function press(name: string, key: string | number) {
  group(name).forEach((b) =>
    b.setAttribute('aria-pressed', String(b.getAttribute('data-' + name) === String(key))),
  );
}
function bind(name: string, select: (key: string) => void) {
  group(name).forEach((b) => (b.onclick = () => select(b.getAttribute('data-' + name)!)));
}
function display(id: string, value: string) {
  document.querySelector('#abr output[for="' + id + '"]')!.textContent = value;
  input(id).setAttribute('aria-valuetext', value);
}
function save(name: string, csv: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'ABR-' + name + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function chirp() {
  const amount = input('offset').valueAsNumber;
  display('offset', amount + '%');
  const rows = arrivals(amount),
    ends = rows.map((v) => v.arrival);
  put('spread', '最早与最晚到达相差 ' + ms(Math.max(...ends) - Math.min(...ends)));
  const x = (t: number) => 74 + 62 * t;
  const axis = Array.from(
    { length: 7 },
    (_, i) =>
      `<path d="M${x(i)} 4V130" stroke="#e1e3ef"/><text x="${x(i)}" y="148" text-anchor="middle">${i}</text>`,
  );
  const paths = rows.map(
    ({ frequency, input, arrival }, i) => `<g transform="translate(0,${15 + 25 * i})">
    <title>${frequency} kHz · 输入 ${ms(input)} · 到达 ${ms(arrival)}</title>
    <text x="58" y="4" text-anchor="end">${frequency} kHz</text>
    <path d="M${x(input)} 0H${x(arrival)}" stroke="#9078c2" stroke-width="2"/>
    <circle cx="${x(input)}" r="5" fill="white" stroke="#7351b0" stroke-width="2"/>
    <circle cx="${x(arrival)}" r="5" fill="#157867"/></g>`,
  );
  get('arrivals').innerHTML = axis.join('') + paths.join('');
  get('arrivals').setAttribute(
    'aria-label',
    rows.map((r) => r.frequency + ' kHz 输入 ' + ms(r.input) + '，到达 ' + ms(r.arrival)).join('。'),
  );
}

type Chart = Parameters<ReturnType<typeof createChart>>[0];
type Plot = Pick<Chart, 'title' | 'note' | 'series' | 'stats' | 'markers' | 'guides'>;
type Pair = { a: number[]; b: number[]; mean: number[]; difference: number[] };
function traces(pair: Pair, split: boolean, polar = false): Trace[] {
  return split
    ? [
        { name: polar ? '半和' : '平均 (A + B) / 2', color: mint, values: pair.mean },
        { name: polar ? '半差' : '差分 (A − B) / 2', color: gold, values: pair.difference },
      ]
    : [
        { name: polar ? '正极性' : '重复 A', color: mint, values: pair.a },
        { name: polar ? '负极性' : '重复 B', color: violet, values: pair.b, dash: '5 2' },
      ];
}
const peaksPlot = (scenario: number, picks: Picks): Plot => {
  const { values } = example(scenario),
    m = metrics(values, picks);
  const markers = picks.flatMap((index, i) =>
    index === null ? [] : [{ index, name: marks[i], color: i === 3 ? blue : gold, below: i === 3 }],
  );
  return {
    title: '短声 ABR',
    note: '触发后 0–12 ms · 正向朝上',
    markers,
    series: [{ name: '合成电位', color: mint, values }],
    stats: [
      ['I–III 间期', ms(m.iIII)],
      ['III–V 间期', ms(m.iiiV)],
      ['I–V 间期', ms(m.iV), gold],
      ['V 波峰谷幅', uv(m.amplitude), blue],
    ],
  };
};

export function initABR() {
  const chart = createChart(document.querySelector<SVGSVGElement>('#rem-plot')!);
  let page = 'peaks',
    cursor = 110;
  function plot(data: Plot) {
    const { series } = data;
    const max = Math.max(...series.flatMap((s) => s.values.map(Math.abs)));
    const step = max <= 0.53 ? 0.2 : max <= 0.85 ? 0.3 : 0.4;
    const y = [-3, -2, -1, 0, 1, 2, 3].map((n) => +(n * step).toFixed(1));
    function paint() {
      input('cursor').value = String(cursor);
      display('cursor', ms(times[cursor]));
      input('back').disabled = cursor === 0;
      input('forward').disabled = cursor === times.length - 1;
      put(
        'read-cursor',
        ms(times[cursor]) + ' · ' + series.map((s) => fixed(s.values[cursor], 3)).join(' / ') + ' μV',
      );
      chart({
        ...data,
        x: times,
        labels: [0, 2, 4, 6, 8, 10, 12],
        xLabel: '刺激后时间 (ms)',
        unit: '电位 (μV)',
        y,
        selected: cursor,
        choose:
          page === 'quiz'
            ? undefined
            : (i) => {
                cursor = i;
                paint();
              },
      });
    }
    paint();
  }
  function csv(name: string, columns: string[], values: number[][], picks?: Picks) {
    get('export').onclick = () => {
      const heading = ['time_ms', ...columns, ...(picks ? ['marks'] : [])].join(',');
      const rows = times.map((t, i) =>
        [
          t.toFixed(2),
          ...values.map((s) => s[i].toFixed(7)),
          ...(picks ? [marks.filter((_, k) => picks[k] === i).join('|')] : []),
        ].join(','),
      );
      save(name, [heading, ...rows].join('\r\n'));
    };
  }
  let scenario = 0,
    manual = false,
    active = 2,
    checked = false;
  let picked: Picks = [null, null, null, null];
  const current = () => example(scenario);
  function drawPeaks() {
    const { values, reference } = current();
    const picks = manual ? picked : reference;
    plot(peaksPlot(scenario, picks));
    input('scenario').value = String(scenario);
    press('mode', manual ? 'manual' : 'guide');
    press('mark', active);
    group('mark').forEach((b, i) => {
      const index = picks[i];
      b.querySelector('b')!.textContent = index === null ? '—' : fixed(times[index]);
    });
    get('manual').hidden = !manual;
    put('mark', '标记 ' + marks[active]);
    input('unmark').disabled = picked[active] === null;
    let hint = [
      '选择 I、III、V 或后谷可定位游标。试试「自己标峰」，测量 I–V 间期与 V 波峰谷幅。',
      '三个峰和后谷都向后移动了 0.80 ms。比较原图，看看哪些测量值保持不变。',
      'I 波不清，涉及它的两项间期留空。仍可测量 III–V 间期与 V 波峰谷幅。',
    ][scenario];
    if (manual) {
      const errors = reference.flatMap((r, i) => {
        const v = picked[i];
        if (r === null) return v === null ? [] : [marks[i] + ' 应留空'];
        if (v === null) return [marks[i] + ' 未标记'];
        return Math.abs(v - r) <= 3 ? [] : [marks[i] + (v > r ? ' 偏晚' : ' 偏早')];
      });
      hint = checked
        ? errors.length
          ? '请再核对，' + errors.join('，') + '。'
          : '四处判断都与参考一致。各点允许偏差 ±0.15 ms。'
        : '先选特征点，再点波形或微调游标，按「标记」保存当前位置。辨认不出的波峰请留空。';
    }
    put('feedback', hint);
    csv('peaks-' + (scenario + 1), ['potential_uV'], [values], picks);
  }
  function resetPeaks() {
    manual = false;
    active = 2;
    checked = false;
    picked = [null, null, null, null];
    cursor = current().reference[2]!;
    drawPeaks();
  }
  input('scenario').onchange = () => {
    scenario = Number(input('scenario').value);
    resetPeaks();
  };
  get('peak-reset').onclick = () => {
    scenario = 0;
    resetPeaks();
  };
  bind('mode', (v) => {
    manual = v === 'manual';
    checked = false;
    drawPeaks();
  });
  bind('mark', (v) => {
    active = Number(v);
    cursor = (manual ? picked : current().reference)[active] ?? cursor;
    drawPeaks();
  });
  input('cursor').oninput = () => {
    cursor = input('cursor').valueAsNumber;
    drawPeaks();
  };
  for (const [i, id] of ['back', 'forward'].entries())
    get(id).onclick = () => {
      cursor += i ? 1 : -1;
      drawPeaks();
    };
  get('mark').onclick = () => {
    manual = true;
    checked = false;
    picked[active] = cursor;
    drawPeaks();
  };
  get('unmark').onclick = () => {
    checked = false;
    picked[active] = null;
    drawPeaks();
  };
  get('clear').onclick = () => {
    checked = false;
    picked.fill(null);
    drawPeaks();
  };
  get('check').onclick = () => {
    checked = true;
    drawPeaks();
  };
  input('offset').oninput = chirp;
  chirp();

  const oae = decodeOAE(new URLSearchParams(location.search).get('oae'));
  const run = { ...defaultRun, ear: oae?.setup.ear ?? 0 };
  const history: Attempt[] = [];
  let difference = false;
  function drawStack() {
    const range = bracket(history, run);
    put('series-title', ears[run.ear] + ' · ' + stimuli[run.stimulus] + '声级序列');
    put('estimate', range ? `响应阈值区间　(${range.low}, ${range.high}] dB nHL` : '尚未确定区间');
    input('export-log').disabled = !history.length;
    const rows = latest(history, run);
    get('stack').innerHTML = levels
      .map((level, i) => {
        const row = rows[i];
        const p = response(row ?? { ...run, level });
        const line = (values: number[]) =>
          values.map((v, j) => j * 2 + ',' + (27 - 42 * v).toFixed(1)).join(' ');
        const status = row ? (row.choice === row.expected ? row.choice : '需再判读') : '待判读';
        return `<button data-visit="${level}" aria-pressed="${run.level === level}">
       <b>${level} <small>dB nHL</small></b>
       <svg aria-hidden="true" viewBox="0 0 480 54" preserveAspectRatio="none">
       <path d="M0 27H480M80 0V54M160 0V54M240 0V54M320 0V54M400 0V54" stroke="#dce1ee"/>
       <polyline points="${line(p.a)}" stroke="#0e796b" fill="none" stroke-width="1.3"/>
       <polyline points="${line(p.b)}" stroke="#7656b1" fill="none" stroke-width="1.2" stroke-dasharray="4 2"/>
       </svg><span>${status}<small>${row ? row.count : run.count} 次</small></span></button>`;
      })
      .join('');
    bind('visit', (v) => {
      const i = levels.indexOf(Number(v));
      run.level = levels[i];
      run.count = rows[i]?.count ?? run.count;
      drawThreshold();
      get('threshold').scrollIntoView({ block: 'start' });
    });
    get('oae-reference').hidden = !oae || run.ear !== oae.setup.ear;
    if (oae) {
      const p = oae.setup;
      get('oae-reference').querySelector('h3')!.textContent =
        `耳声发射检查室 · 示例 0${p.example + 1} · ${ears[p.ear]} ${methods[p.method]}`;
      get('oae-reference').querySelector('p')!.textContent =
        `${oae.verdict} · ${p.stable ? '探头稳定' : '探头不稳'} · 平均 ${p.count} 次 · ${oae.quality ? '达标 ' + oae.hits + '/' + oae.rows.length + ' 带' : oae.reason}`;
    }
  }
  function drawThreshold() {
    const pair = response(run);
    const current = latest(history, run).find((a) => a?.level === run.level && a?.count === run.count);
    input('stimulus').value = String(run.stimulus);
    press('ear', run.ear);
    press('level', run.level);
    press('count', run.count);
    press('repeat', difference ? 'split' : 'pair');
    press('verdict', current ? decisions.indexOf(current.choice) : -1);
    put('level-text', run.level + ' dB nHL');
    put('count', run.count + ' 次');
    plot({
      title: ears[run.ear] + ' · ' + stimuli[run.stimulus],
      note: '两次独立模拟 · 触发后 0–12 ms',
      series: traces(pair, difference),
      stats: [
        ['刺激声级', run.level + ' dB nHL'],
        ['每条平均', run.count + ' 次'],
        ['半差均方根', uv(pair.residual), gold],
        ['本级判断', current?.choice ?? '待判读', blue],
      ],
    });
    const feedback = current
      ? (current.choice === current.expected ? '判断一致。' : '请再对照。') +
        (current.expected === '不确定'
          ? '本次噪声过高，不能据此认定未检出。增加平均次数后再判读。'
          : current.expected === '可重复响应'
            ? '两次都有相近的 V 波和后谷。可降低声级，寻找可靠的未检出记录。'
            : '本级噪声足够低，模拟信号里没有加入响应。回看高一级的记录，确认能否限定区间。')
      : '观察两次波形在相近时刻是否共同出现正峰及随后下行的负谷。先判断噪声是否允许下结论。';
    const range = bracket(history, run);
    const resolved = range && current && (run.level === range.low || run.level === range.high);
    put(
      'feedback',
      resolved
        ? `判断一致。已确认 ${range.low} dB nHL 未检出，${range.high} dB nHL 有可重复响应。换一耳或换一种刺激再试。`
        : feedback,
    );
    const retry = current?.expected === '不确定';
    const raise = current?.choice === '未检出' && current.expected === current.choice;
    const next = run.level + (raise ? 10 : -10);
    get('next-level').hidden = !retry && !levels.includes(next);
    put('next-level', retry ? '改用 256 次平均' : (raise ? '升至 ' : '降至 ') + next + ' dB nHL');
    get('next-level').onclick = () => {
      if (retry) run.count = 256;
      else run.level = next;
      drawThreshold();
    };
    csv(
      `threshold-${run.ear ? 'L' : 'R'}-s${run.stimulus}-${run.level}nHL-N${run.count}`,
      ['A_uV', 'B_uV', 'mean_uV', 'half_difference_uV'],
      [pair.a, pair.b, pair.mean, pair.difference],
    );
    drawStack();
  }
  get('export-log').onclick = () => save('judgments', attemptsCSV(history));
  bind('ear', (v) => {
    run.ear = Number(v);
    drawThreshold();
  });
  bind('level', (v) => {
    run.level = Number(v);
    drawThreshold();
  });
  bind('repeat', (v) => {
    difference = v === 'split';
    drawThreshold();
  });
  input('stimulus').onchange = () => {
    run.stimulus = Number(input('stimulus').value);
    drawThreshold();
  };
  bind('verdict', (v) => {
    history.push(judge(run, decisions[Number(v)]));
    drawThreshold();
  });

  let polarCount = 256,
    half = false;
  function drawPolarity() {
    const blocked = input('blocked').checked,
      artifact = input('artifact').checked,
      cm = input('cm').checked;
    const p = polarity({ blocked, artifact, cm, count: polarCount });
    press('count', polarCount);
    press('sign', half ? 'split' : 'pair');
    put('count', polarCount + ' 次');
    const peak = (s: number[]) => uv(Math.max(...s.map(Math.abs)));
    plot({
      title: '刺激极性对照',
      note: '半和保留共同成分 · 半差保留反转成分',
      series: traces(p, half, true),
      stats: [
        ['模拟声路', blocked ? '已阻断' : '开放'],
        ['设备伪迹', artifact ? '开启' : '关闭'],
        ['半和绝对峰值', peak(p.mean), mint],
        ['半差绝对峰值', peak(p.difference), gold],
      ],
    });
    put(
      'feedback',
      blocked
        ? artifact
          ? '声路已阻断，约 0.55 ms 处仍有随极性反转的设备伪迹。半差出现振荡并不能证明来自耳蜗。'
          : '声路已阻断，设备伪迹也已关闭。两条记录只剩各自的模拟噪声。'
        : artifact
          ? '启用「阻断模拟声路」，观察哪些早期振荡仍会保留。'
          : cm
            ? '切换到半和与半差，比较早期反转成分与后续共同成分。'
            : '声路开放，反转成分已关闭。两条记录共享神经响应，半差里只剩模拟噪声。',
    );
    csv(
      `polarity-path${Number(!blocked)}-cm${Number(cm)}-artifact${Number(artifact)}-N${polarCount}`,
      ['positive_uV', 'negative_uV', 'half_sum_uV', 'half_difference_uV'],
      [p.a, p.b, p.mean, p.difference],
    );
  }
  bind('sign', (v) => {
    half = v === 'split';
    drawPolarity();
  });
  bind('count', (v) => {
    if (page === 'threshold') {
      run.count = Number(v);
      drawThreshold();
    } else {
      polarCount = Number(v);
      drawPolarity();
    }
  });
  for (const id of ['blocked', 'artifact', 'cm']) input(id).onchange = drawPolarity;
  get('polarity-reset').onclick = () => {
    polarCount = 256;
    half = false;
    input('blocked').checked = input('artifact').checked = false;
    input('cm').checked = true;
    drawPolarity();
  };
  const quiz = createChallenge((kind) => {
    if (kind === 'delay' || kind === 'missing') {
      const scenario = kind === 'delay' ? 1 : 2;
      const reference = example(scenario).reference;
      const data = peaksPlot(scenario, reference);
      data.stats = marks.map((m, i) => [m, reference[i] === null ? '—' : ms(times[reference[i]!])]);
      plot(data);
    } else if (kind === 'artifact') {
      const p = polarity({ blocked: true, cm: true, artifact: true, count: 1024 });
      plot({
        title: '已阻断模拟声路',
        note: '两次刺激极性相反',
        series: traces(p, true, true),
        stats: [
          ['声路', '阻断'],
          ['每条平均', '1024 次'],
          ['早期振荡', '约 0.55 ms'],
          ['刺激', '短声'],
        ],
      });
    } else {
      const count = kind === 'noise' ? 16 : 256,
        level = kind === 'noise' ? 20 : 30;
      const p = response({ ...defaultRun, count, level });
      plot({
        title: '右耳 · 短声',
        note: '模拟重复记录',
        series: traces(p, false),
        stats: [
          ['声级', level + ' dB nHL'],
          ['每条平均', count + ' 次'],
          ['半差均方根', uv(p.residual), gold],
          ['刺激耳', '右耳'],
        ],
      });
    }
  });
  const positions: Record<string, number> = { peaks: 110, threshold: 120, polarity: 32, quiz: 110 };
  function navigate() {
    positions[page] = cursor;
    const hash = location.hash.slice(1);
    page = Object.hasOwn(positions, hash) ? hash : 'peaks';
    cursor = positions[page];
    document
      .querySelectorAll<HTMLElement>('#abr [data-show]')
      .forEach((n) => (n.hidden = n.dataset.show !== page));
    document.querySelectorAll<HTMLElement>('#abr [data-page]').forEach((n) => {
      if (n.dataset.page === page) n.setAttribute('aria-current', 'page');
      else n.removeAttribute('aria-current');
    });
    get('review').hidden = true;
    get('averaging').hidden = page !== 'threshold' && page !== 'polarity';
    get('next-level').hidden = page !== 'threshold';
    get('export').parentElement!.hidden = page === 'quiz';
    if (page === 'peaks') drawPeaks();
    else if (page === 'threshold') drawThreshold();
    else if (page === 'polarity') drawPolarity();
    else quiz();
  }
  window.addEventListener('hashchange', navigate);
  navigate();
}
