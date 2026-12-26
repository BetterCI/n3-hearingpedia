import { profiles } from '../data/casebook';
import { speechPreset, speechLevel, listLength } from '../data/ci-visits';
import {
  models,
  counts,
  steps,
  percent,
  summary,
  nameOf,
  units,
  track,
  trialsCSV,
  estimate,
  recognition,
  wilson,
  wordList,
  type Environment,
} from '../lib/speech-room';
import { createChart, blue, mint, gold, violet } from './real-ear-plot';
import { initListening } from './speech-room-audio';

const el = (id: string) => document.getElementById(id)!;
const input = (id: string) => el(id) as HTMLInputElement;
const button = (id: string) => el(id) as HTMLButtonElement;
const put = (id: string, value: string) => (el(id).textContent = value);
const all = (data: string) => document.querySelectorAll<HTMLButtonElement>('#speech [data-' + data + ']');
function bind(data: string, fn: (v: string) => void) {
  all(data).forEach((b) => (b.onclick = () => fn(b.dataset[data]!)));
}
function highlight(data: string, value: string | number) {
  all(data).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[data] === String(value))));
}
const signed = (n: number) => (n > 0 ? '+' + n : String(n));
const pct = (n: number) => n.toFixed(1).replace(/\.0$/, '') + '%';
const at = (n: number | null, env: Environment) =>
  n === null ? '未达到' : (env === 'noise' ? signed(n) : String(n)) + ' ' + units[env];
const y = [0, 20, 40, 50, 60, 80, 100];
const sequence = (min: number, max: number) => Array.from({ length: max - min + 1 }, (_, i) => min + i);
const views = ['pi', 'srt', 'words', 'noise'];
type Mark = { correct: boolean; auto: boolean };
const session = () => ({ quiet: 0, noise: 0, marks: [] as Mark[] });
export function initSpeechRoom() {
  const cancel = initListening();
  const chart = createChart(document.querySelector<SVGSVGElement>('#rem-plot')!);
  const profile = el('profile') as HTMLSelectElement;
  const link = el('case-link') as HTMLAnchorElement;
  const cursor = { quiet: 45, noise: 0 };
  let view = 'pi',
    env: Environment = 'quiet',
    id = 'demo',
    side = 0,
    normalCount = 25,
    wordLevel = 70,
    fixed = false;
  const sessions = new Map<string, ReturnType<typeof session>>();
  let ci: ReturnType<typeof speechPreset>;
  const scores = () => {
    const key = ci
      ? ci.label
      : view === 'words' && fixed
        ? 'fixed:' + normalCount
        : [id, side, view === 'words' ? wordLevel + '-' + normalCount : 'track'].join(':');
    if (!sessions.has(key)) sessions.set(key, session());
    return sessions.get(key)!;
  };
  const name = () => nameOf(id, side);
  let csv = '';
  function report(
    title: string,
    description: string,
    columns: string[],
    rows: (string | number)[][],
    data: string,
  ) {
    put('report-title', title);
    put('report-note', description);
    // Only predefined profiles, generated scores and exercise words enter these cells.
    el('report').innerHTML =
      '<thead><tr>' +
      columns.map((c) => `<th scope="col">${c}</th>`).join('') +
      '</tr></thead><tbody>' +
      (rows.length
        ? rows.map((row) => '<tr>' + row.map((c) => `<td>${c}</td>`).join('') + '</tr>').join('')
        : `<tr><td colspan="${columns.length}">完成第一词后，这里会列出应答记录。</td></tr>`) +
      '</tbody>';
    csv = data;
    button('download').disabled = !rows.length;
  }
  function curves() {
    const quiet = env === 'quiet',
      pair = models[id],
      x = quiet ? sequence(0, 100) : sequence(-16, 16);
    const value = cursor[env],
      unit = units[env],
      min = x[0],
      max = x.at(-1)!;
    const points = pair.map((m) => (quiet ? m.quiet : m.snr));
    const names = pair.map((_, i) => nameOf(id, i));
    const rates = pair.map((m) => percent(m, env, value));
    const jump = (n: number) => {
      cursor[env] = n;
      curves();
    };
    highlight('env', env);
    Object.assign(input('level'), { min: String(min), max: String(max), value: String(value) });
    put('level-title', quiet ? '言语声级' : '信噪比');
    put('level-value', at(value, env));
    put('min', at(min, env));
    put('max', at(max, env));
    chart({
      title: quiet ? '强度与言语识别率' : '信噪比与言语识别率',
      note: '金色虚线为 50% 目标 · 点击图中任一位置移动游标',
      unit: '正确率 · %',
      xLabel: quiet ? '言语声级 · dB HL' : '信噪比 · dB SNR',
      x,
      y,
      selected: value - min,
      labels: quiet ? sequence(0, 10).map((i) => 10 * i) : [-16, -12, -8, -4, 0, 4, 8, 12, 16],
      series: pair.map((m, i) => ({
        name: names[i],
        color: i ? blue : mint,
        dash: i ? '6 4' : '',
        values: x.map((v) => percent(m, env, v)),
      })),
      guides: [{ x1: min, y1: 50, x2: max, y2: 50, color: gold }],
      stats: [
        [quiet ? '言语声级' : '信噪比', at(value, env)],
        [names[0], pct(rates[0]), mint],
        [names[1], pct(rates[1]), blue],
        ['相差（百分点）', Math.abs(rates[0] - rates[1]).toFixed(1), gold],
      ],
      choose: (i) => jump(x[i]),
    });
    el('comparisons').innerHTML = names
      .map(
        (n, i) =>
          `<div class="compare"><div class="between"><strong>${n}</strong><b>${pct(rates[i])}</b></div><div class="rail"><i style="width:${rates[i]}%"></i></div><small>50% 点 · ${at(points[i], env)}</small></div>`,
      )
      .join('');
    const tip = points.includes(null)
      ? '左耳的曲线上限低于 50%，无法给出对应的阈值。试试切换到左耳完成追踪。'
      : id === 'demo' && quiet
        ? 'A 和 B 都在 30 dB HL 达到 50%。把游标推到 70 dB HL，再比较两条曲线的上限。'
        : id === '07'
          ? '两耳曲线重合。切换安静与噪声，比较 70 dB HL 和 0 dB SNR 下的识别率。'
          : quiet
            ? '阈值只描述曲线经过 50% 的位置。比较相同声级下两条曲线的高度。'
            : '在相同条件下，达到 50% 所需的信噪比越低，表示模型能在更强的相对噪声中达到目标。';
    put('pi-tip', tip);
    const target = points[side];
    button('threshold-point').disabled = target === null;
    put('threshold-point', target === null ? name() + '无 50% 点' : '定位' + name() + ' 50% 点');
    put('measure', '追踪' + name() + ' →');
    button('threshold-point').onclick = () => {
      if (target !== null) jump(target);
    };
    report(
      '安静与噪声对照',
      '每行使用同一组模型参数。阈值为曲线的 50% 点，识词成绩按整词取整。',
      ['对象', '安静 SRT', '70 dB HL · 25 词', '噪声 SRT', '0 dB SNR 正确率'],
      pair.map((m, i) => {
        const r = summary(m);
        return [
          names[i],
          at(r.quiet, 'quiet'),
          r.words.hits + '/25 · ' + pct(r.words.rate),
          at(r.snr, 'noise'),
          pct(r.atZero),
        ];
      }),
      [
        'profile,condition,unit,level,' + names.join(','),
        ...x.map((v) => [id, env, unit, v, ...pair.map((m) => percent(m, env, v).toFixed(3))].join(',')),
      ].join('\r\n'),
    );
    put('download', '导出曲线 CSV ↓');
  }
  function progress(done: number, total: number, target: string, reply: string) {
    put('counter', `${done} / ${total}`);
    Object.assign(el('done'), { max: total, value: done });
    put('target', target);
    put('reply', reply);
    button('restart').disabled = button('undo').disabled = done === 0;
    button('finish').disabled = button('next').disabled = done === total;
    all('grade').forEach((b) => (b.disabled = done === total));
    put('download', '导出应答 CSV ↓');
  }
  function adaptive() {
    const quiet = view === 'srt',
      condition = quiet ? 'quiet' : 'noise',
      unit = units[condition];
    const m = models[id][side],
      target = quiet ? m.quiet : m.snr;
    const trials = track(id, side, condition),
      n = scores()[condition],
      rows = trials.slice(0, n);
    const last = rows.at(-1),
      done = n === steps;
    const mean = estimate(rows, target);
    const result = mean === null ? (done ? '无法估计' : '待完成') : at(mean, condition);
    const next = done ? '已结束' : at(trials[n].level, condition);
    const colors = side ? blue : mint;
    const ref = id === 'demo' && side === 0 && !quiet;
    const points = rows.map((t, index) => ({
      index,
      name: t.correct ? '✓' : '×',
      color: t.correct ? mint : gold,
      below: !t.correct,
    }));
    const levels = trials.map((t) => t.level);
    const limits = quiet ? sequence(0, 10).map((v) => v * 10) : [-16, -12, -8, -4, 0, 4, 8, 12, 16];
    chart({
      title: quiet ? '安静下言语接收阈' : '噪声下言语接收阈',
      unit,
      xLabel: '呈现次数',
      x: sequence(1, steps),
      labels: [1, 4, 8, 12, 16, 20, 24],
      y: limits,
      selected: Math.max(n - 1, 0),
      window: [4.5, 24],
      series: [
        {
          name: (ref ? '词条图 3' : name()) + (n ? ' · 呈现值' : ' · 起始档'),
          color: colors,
          values: levels,
          endAt: n || 1,
        },
      ],
      markers: n ? points : [{ index: 0, name: '起点', color: gold }],
      guides: mean === null ? [] : [{ x1: 5, x2: 24, y1: mean, y2: mean, color: gold }],
      note: '✓ 正确　× 错误　底色为第 5–24 次' + (mean !== null ? ' · 虚线为均值' : ''),
      stats: [
        ['上次呈现', last ? at(last.level, condition) : '—', colors],
        ['下次呈现', next],
        ['保留次数', Math.max(n - 4, 0) + ' / 20'],
        ['追踪估计', result, gold],
      ],
    });
    put(
      'rule',
      `从 ${at(levels[0], condition)} 开始。复述正确，下一次降低 ${quiet ? 5 : 2} dB，错误则升高同样的步长。前 4 次用于适应。`,
    );
    progress(n, steps, last?.word ?? '—', last?.reply ?? '—');
    put('item', n ? '第 ' + n + ' 次 · ' + (last!.correct ? '正确' : '错误') : '等待呈现');
    put(
      'feedback',
      done
        ? mean === null
          ? '本轮无法估计阈值。' +
            (target === null ? '模型正确率达不到 50%。' : '检查是否触及量程或应答过于单一。')
          : '后 20 次均值为 ' +
            result +
            '。' +
            (ref
              ? '这是词条图 3 的独立记录，与曲线 A 的设定值分开看。'
              : '模型 50% 点为 ' + at(target, condition) + '，有限次追踪会有偏差。')
        : last
          ? `刚才呈现 ${at(last.level, condition)}，下次为 ${next}。${last.clipped ? '已到模拟量程边界。' : ''}`
          : '点击「呈现下一词」逐次查看模拟应答，或直接完成余下试次。',
    );
    put('next', done ? '已完成' : '呈现下一词');
    report(
      name() + ' · ' + (quiet ? '安静' : '噪声') + '追踪记录',
      ref ? '复现《言语接收阈》图 3 的应答顺序。' : '按呈现顺序记录，最后一行的下一档不参与平均。',
      ['试次', '呈现值 · ' + unit, '目标词', '复述', '判断', '下一档 · ' + unit, '阶段'],
      rows.map((t, i) => [
        i + 1,
        t.level,
        t.word,
        t.reply,
        t.correct ? '正确' : '错误',
        t.next + (t.clipped ? '（限幅）' : ''),
        i < 4 ? '适应' : '保留',
      ]),
      trialsCSV(rows, id, side, condition),
    );
  }
  function selectObservation(key: 'condition' | 'visit', value: string) {
    const url = new URL(location.href);
    url.searchParams.set(key, value);
    history.replaceState(null, '', url);
    readURL();
  }
  bind('visit', (v) => selectObservation('visit', v));
  bind('condition', (v) => selectObservation('condition', v));
  function words() {
    const count = ci ? listLength : normalCount;
    const results = ci
      ? (ci.previous ? ci.visit.previous! : ci.visit.words).map((hits) => wilson(hits, listLength))
      : counts.map((n) => (fixed ? wilson(n * 0.8, n) : recognition(models[id][side], wordLevel, n)));
    const selected = ci ? ci.condition : counts.indexOf(count),
      score = results[selected],
      items = wordList(score.hits, count);
    const marks = scores().marks,
      n = marks.length,
      done = n === count;
    const current = items[Math.min(n, count - 1)],
      marked = marks.filter((m) => m.correct).length;
    const auto = marks.filter((m) => m.auto).length;
    const differences = marks.filter((v, i) => v.correct !== items[i].correct).length;
    input('fixed').checked = fixed;
    input('word-level').disabled = fixed;
    input('word-level').value = String(wordLevel);
    put('word-value', fixed ? '固定 80%' : at(wordLevel, 'quiet'));
    highlight('count', count);
    chart({
      title: ci ? '声场识词 · ' + speechLevel + ' dB SPL' : '词表长度与计分区间',
      unit: '正确率 · %',
      xLabel: ci ? '条件 · dB SNR' : '词数',
      x: ci ? [0, 1, 2, 3] : counts,
      format: ci ? (v) => ['安静', '+10', '+5', '0'][v] : undefined,
      y,
      selected,
      series: [
        { name: '示例识词率', color: mint, values: results.map((r) => r.rate) },
        { name: '95% 上限', color: blue, dash: '5 4', values: results.map((r) => r.high) },
        { name: '95% 下限', color: violet, dash: '5 4', values: results.map((r) => r.low) },
      ],
      guides: results.map((r, i) => ({
        x1: ci ? i : r.total,
        x2: ci ? i : r.total,
        y1: r.low,
        y2: r.high,
        color: gold,
      })),
      note: ci
        ? '每组 50 词 · 点选条件切换计分记录，图中显示 Wilson 区间'
        : '按模拟复述计算 Wilson 区间 · 点击图中词数切换词表',
      stats: [
        ['模拟答对', score.hits + ' / ' + count],
        ['识词率', pct(score.rate), mint],
        ['95% 下限', pct(score.low), violet],
        ['95% 上限', pct(score.high), blue],
      ],
      choose: (i) => {
        if (ci) return selectObservation('condition', String(i));
        normalCount = counts[i];
        words();
      },
    });
    progress(n, count, current.word, current.reply);
    put('item', done ? '已完成 · 最后一词' : '第 ' + (n + 1) + ' 词');
    put(
      'feedback',
      n
        ? (marks[n - 1].auto
            ? ''
            : marks[n - 1].correct === items[n - 1].correct
              ? '上一词计分一致。'
              : '上一词计分有误，可撤回。') +
            `手动 ${n - auto} 词，自动 ${auto} 词，${differences} 处需复核。` +
            (done ? `全表记对 ${marked}/${n} 词（${pct((100 * marked) / n)}）。` : '')
        : '比较目标词和模拟复述，整词相同记为正确。图上显示参考成绩，你的计分单独记录。',
    );
    const rows = items.slice(0, n);
    report(
      (ci ? ci.label : fixed ? '固定 80% 示例' : name() + ' · ' + at(wordLevel, 'quiet')) +
        ' · ' +
        count +
        ' 词',
      ci
        ? '各次随访和各个条件分别保留计分。完成余下会按参考答案自动计分。'
        : '切换声级、词数或对象后分别保留计分。完成余下会按参考答案自动计分。',
      ['序号', '目标词', '复述', '参考', '计分', '方式', '核对'],
      rows.map((t, i) => [
        i + 1,
        t.word,
        t.reply,
        t.correct ? '正确' : '错误',
        marks[i].correct ? '正确' : '错误',
        marks[i].auto ? '自动' : '手动',
        marks[i].auto ? '—' : t.correct === marks[i].correct ? '一致' : '请复核',
      ]),
      [
        ci
          ? 'case_visit_condition,side,level_dB_SPL,count,trial,word,reply,correct,marked_correct,method'
          : 'profile,side,level_dB_HL,count,trial,word,reply,correct,marked_correct,method',
        ...rows.map((t, i) =>
          [
            ci ? ci.label : fixed ? 'fixed80' : id,
            ci ? ci.visit.ear : fixed ? '' : name(),
            ci ? speechLevel : fixed ? '' : wordLevel,
            count,
            i + 1,
            t.word,
            t.reply,
            Number(t.correct),
            Number(marks[i].correct),
            marks[i].auto ? 'auto' : 'manual',
          ].join(','),
        ),
      ].join('\r\n'),
    );
    button('finish').onclick = () => {
      marks.push(...items.slice(n).map((t) => ({ correct: t.correct, auto: true })));
      words();
    };
  }
  function render() {
    all('page').forEach((a) =>
      a.dataset.page === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'),
    );
    all('show').forEach((s) => (s.hidden = !s.dataset.show!.split(' ').includes(view)));
    const p = profiles.find((item) => item.id === id) ?? profiles.at(-1)!;
    link.hash = 'case-' + p.id;
    link.textContent = '综合病例 · ' + p.title + ' ↗';
    profile.value = id;
    put('active-ear', ci ? ci.label : view === 'words' && fixed ? '固定 80% 示例' : name());
    link.hidden = !!ci;
    el('exit-ci').hidden = el('ci-tools').hidden = !ci;
    el('side-tools').hidden = el('regular-source').hidden = !!ci;
    el('word-tools').hidden = view !== 'words' || !!ci;
    const ciLink = el('ci-cases-link') as HTMLAnchorElement;
    ciLink.hash = ci ? 'case-' + ci.visit.id : '';
    if (ci) {
      el('visit-options').hidden = !ci.visit.previous;
      highlight('visit', ci.previous ? 'previous' : 'current');
      highlight('condition', ci.condition);
      put('ci-word-setup', '单侧人工耳蜗 · ' + ci.label + '。以下复述按病例答对数模拟，计分不回写病例。');
    }
    put('side-title', id === 'demo' ? '选择曲线' : '选择耳侧');
    all('side').forEach((b, i) => {
      b.textContent = nameOf(id, i);
      b.disabled = view === 'words' && fixed;
    });
    highlight('side', side);
    if (view === 'pi') curves();
    else if (view === 'words') words();
    else {
      const condition = view === 'srt' ? 'quiet' : 'noise';
      button('finish').onclick = () => {
        scores()[condition] = steps;
        adaptive();
      };
      adaptive();
    }
  }
  function readURL() {
    cancel();
    const params = new URLSearchParams(location.search);
    const incoming = params.get('case');
    id = profiles.find((p) => p.id === incoming)?.id ?? 'demo';
    side = params.get('ear') === '1' ? 1 : 0;
    const hash = location.hash.slice(1);
    view = views.includes(hash) ? hash : 'pi';
    ci = view === 'words' ? speechPreset(location.search) : undefined;
    render();
  }
  function updateURL() {
    const url = new URL(location.href);
    ci = undefined;
    for (const key of ['ci', 'visit', 'condition']) url.searchParams.delete(key);
    if (id === 'demo') url.searchParams.delete('case');
    else url.searchParams.set('case', id);
    url.searchParams.set('ear', String(side));
    history.replaceState(null, '', url);
    cancel();
    render();
  }
  function move(to: string) {
    if (location.hash === '#' + to) render();
    else location.hash = to;
    el(to).scrollIntoView({ block: 'start' });
  }
  button('exit-ci').onclick = updateURL;
  profile.onchange = () => {
    id = profile.value;
    side = 0;
    fixed = false;
    updateURL();
  };
  bind('side', (v) => {
    side = Number(v);
    updateURL();
  });
  bind('env', (v) => {
    env = v as Environment;
    curves();
  });
  input('level').oninput = () => {
    cursor[env] = Number(input('level').value);
    curves();
  };
  button('reset-cursor').onclick = () => {
    cursor[env] = env === 'quiet' ? 45 : 0;
    curves();
  };
  button('measure').onclick = () => move(env === 'quiet' ? 'srt' : 'noise');
  button('next').onclick = () => {
    scores()[view === 'srt' ? 'quiet' : 'noise']++;
    adaptive();
  };
  input('word-level').oninput = () => {
    wordLevel = Number(input('word-level').value);
    words();
  };
  input('fixed').onchange = () => {
    fixed = input('fixed').checked;
    render();
  };
  bind('count', (v) => {
    normalCount = Number(v);
    words();
  });
  bind('grade', (v) => {
    scores().marks.push({ correct: v === '1', auto: false });
    words();
  });
  function back(reset: boolean) {
    const s = scores();
    if (view === 'words') {
      s.marks.length = reset ? 0 : Math.max(s.marks.length - 1, 0);
      words();
    } else {
      const key = view === 'srt' ? 'quiet' : 'noise';
      s[key] = reset ? 0 : Math.max(s[key] - 1, 0);
      adaptive();
    }
  }
  button('undo').onclick = () => back(false);
  button('restart').onclick = () => back(true);
  bind('task', (v) => {
    id = v === 'noise' ? '07' : 'demo';
    side = 0;
    fixed = v === 'words';
    env = 'quiet';
    cursor.quiet = 30;
    normalCount = 25;
    updateURL();
    move(v);
  });
  button('download').onclick = () => {
    const a = document.createElement('a');
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
    a.href = URL.createObjectURL(blob);
    a.download = `speech-${view === 'words' && fixed ? 'fixed80' : id}-${view === 'pi' ? env : name()}-${view}.csv`;
    if (ci) a.download = 'speech-' + ci.label + '.csv';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  window.addEventListener('hashchange', readURL);
  window.addEventListener('popstate', readURL);
  readURL();
}
