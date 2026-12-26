import { examples, questions, views, type View } from '../data/vestibular';
import {
  gaze,
  slowVelocity,
  direction,
  nysTimes,
  headImpulse,
  hitTimes,
  onset,
  offset,
  caloric,
  conditions,
  beats,
  evoked,
  vempTimes,
  csv,
  type Direction,
  type Impulse,
  type Evoked,
} from '../lib/vestibular';
import { createChart, blue, gold, mint, violet } from './real-ear-plot';

const el = (id: string) => document.getElementById(id)!;
const input = (id: string) => el(id) as HTMLInputElement;
const button = (id: string) => el(id) as HTMLButtonElement;
const put = (id: string, text: string) => (el(id).textContent = text);
const buttons = (name: string) => document.querySelectorAll<HTMLButtonElement>('#vestib [data-' + name + ']');
const press = (key: string, value: string | number) =>
  buttons(key).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[key] === String(value))));
const fmt = (value: number, digits = 1) => String(Number(value.toFixed(digits)));
const pct = (value: number | null) => (value === null ? '不可计算' : fmt(Math.abs(value)) + '%');
const scale = (max: number) => [-max, -max / 2, 0, max / 2, max];
const eyeText = (value: number) => fmt(value, 2) + '°';

export function initVestibular() {
  const svg = document.querySelector<SVGSVGElement>('#rem-plot')!;
  const chart = createChart(svg);
  const sample = el('sample') as HTMLSelectElement;
  const presets = { nystagmus: 0, vhit: 1, caloric: 1, vemp: 0 };
  let nys = { ...examples.nystagmus[0][1] },
    hit = { ...examples.vhit[1][1] },
    peaks = structuredClone(examples.caloric[1][1]),
    vemp = { ...examples.vemp[0][1] };
  let view: View = 'nystagmus',
    invert = true;
  const pointer = { nystagmus: 70, vhit: 82, vemp: 26 };
  const marks = [50, 350];
  let data = '',
    frame = 0;
  const answers: Partial<Record<View, number>> = {};
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    put('play', '▷ 半速回放');
    button('play').setAttribute('aria-pressed', 'false');
  }
  function choose(i: number) {
    stop();
    if (view === 'caloric') return;
    pointer[view] = i;
    if (view === 'nystagmus') drawEye();
    else renderPlot();
  }
  function cursor(times: number[], index: number) {
    input('cursor').max = String(times.length - 1);
    input('cursor').value = String(index);
    put('clock', times[index] + ' ms');
    return times[index];
  }
  function table(title: string, note: string, labels: string[], rows: (string | number)[][]) {
    put('result-title', title);
    put('result-note', note);
    el('record').innerHTML =
      '<thead><tr>' +
      labels.map((s) => `<th scope="col">${s}</th>`).join('') +
      '</tr></thead><tbody>' +
      rows.map((row) => '<tr>' + row.map((s) => `<td>${s}</td>`).join('') + '</tr>').join('') +
      '</tbody>';
  }
  let eyeValues: number[] = [];
  const pupils = document.querySelectorAll<SVGGElement>('#vestib .pupil');
  function drawEye() {
    const i = pointer.nystagmus,
      time = cursor(nysTimes, i);
    const { position, phase } = gaze(nys, time);
    const limit = (nys.speed * (nys.period - 50)) / 2000;
    const bound = limit <= 4 ? 5 : 10;
    const velocity = slowVelocity(nys, marks[0], marks[1]);
    pupils.forEach((e) => e.setAttribute('transform', `translate(${position * 4} 0)`));
    chart({
      title: '水平眼震 · ' + (nys.fast === 1 ? '右跳' : '左跳'),
      unit: '水平眼位 · °',
      xLabel: '时间 · ms',
      x: nysTimes,
      labels: [0, 400, 800, 1200, 1600, 2000],
      y: scale(bound),
      selected: i,
      series: [{ name: '眼位 · 向右为正', color: mint, values: eyeValues }],
      markers:
        marks[0] === marks[1]
          ? [{ name: 'P/Q', index: marks[0] / 5, color: gold }]
          : marks.map((t, j) => ({ index: t / 5, name: j ? 'Q' : 'P', color: j ? blue : gold, below: !!j })),
      window: [Math.min(...marks), Math.max(...marks)],
      choose,
      note: '受检者视角 · 黄线标示眼位中心 · 点击图形或拖动时间游标',
      stats: [
        ['时间', time + ' ms'],
        ['眼位', eyeText(position), mint],
        ['当前阶段', phase, phase === '快相' ? gold : mint],
        ['两点慢相速度', velocity === null ? '重选两点' : fmt(velocity) + '°/s', gold],
      ],
    });
  }
  function renderEye() {
    press('fast', nys.fast);
    press('period', nys.period);
    input('speed').value = String(nys.speed);
    put('speed-out', nys.speed + '°/s');
    marks.forEach((t, j) => {
      input('point' + j).value = String(t);
      put('time' + j, t + ' ms');
    });
    const trace = nysTimes.map((t) => gaze(nys, t));
    eyeValues = trace.map((r) => r.position);
    const velocity = slowVelocity(nys, marks[0], marks[1]);
    put(
      'tip',
      velocity === null
        ? '请在同一段缓坡上选两个不同时间。跨过快相会把回跳也算进去。'
        : `慢相${direction(-nys.fast)}，快相${direction(nys.fast)}。P、Q 之间的慢相速度为 ${fmt(velocity)}°/s，眼震按快相命名。`,
    );
    table(
      '两点慢相测速',
      '速度 = 眼位变化量 ÷ 时间差（秒）。读数按 P 到 Q 的顺序相减。',
      ['P 眼位', 'Q 眼位', '眼位变化', '时间差', '慢相速度'],
      [
        [
          eyeText(gaze(nys, marks[0]).position),
          eyeText(gaze(nys, marks[1]).position),
          eyeText(gaze(nys, marks[1]).position - gaze(nys, marks[0]).position),
          fmt((marks[1] - marks[0]) / 1000, 3) + ' s',
          velocity === null ? '不可计算' : fmt(velocity) + '°/s',
        ],
      ],
    );
    data = csv(
      [
        'time_ms',
        'eye_deg_right_positive',
        'phase',
        'fast_direction',
        'period_ms',
        'P_ms',
        'Q_ms',
        'estimated_spv_deg_s',
      ],
      trace.map((r, i) => [
        nysTimes[i],
        r.position,
        r.phase,
        direction(nys.fast),
        nys.period,
        ...marks,
        velocity,
      ]),
    );
    drawEye();
  }
  function play() {
    if (frame) {
      stop();
      return;
    }
    if (pointer.nystagmus >= nysTimes.length - 1) pointer.nystagmus = 0;
    const begin = performance.now(),
      initial = nysTimes[pointer.nystagmus];
    put('play', 'Ⅱ 暂停');
    button('play').setAttribute('aria-pressed', 'true');
    function tick(now: number) {
      const i = Math.min(nysTimes.length - 1, Math.floor((initial + Math.max(0, now - begin) * 0.5) / 5));
      if (pointer.nystagmus !== i) {
        pointer.nystagmus = i;
        drawEye();
      }
      if (i === nysTimes.length - 1) stop();
      else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  function renderHit() {
    const r = headImpulse(hit),
      i = pointer.vhit;
    cursor(hitTimes, i);
    const flip = (v: number) => v * (invert ? -1 : 1);
    press('turn', hit.side);
    press('invert', Number(invert));
    press('correction', hit.correction);
    input('gain').value = String(hit.gain * 100);
    put('gain-out', hit.gain.toFixed(2));
    const bound = Math.max(...r.eye.map(Math.abs)) > 200 ? 450 : 200;
    chart({
      title: '水平头脉冲 · ' + direction(hit.side),
      unit: '角速度 · °/s',
      xLabel: '时间 · ms',
      x: hitTimes,
      labels: [0, 80, 160, 240, 320],
      selected: i,
      y: scale(bound),
      window: [onset, offset],
      choose,
      series: [
        { name: '头速', color: mint, values: r.head },
        { name: invert ? '反转总眼速' : '总眼速', color: gold, values: r.eye.map(flip) },
        { name: invert ? '反转慢相' : '慢相', color: blue, dash: '6 4', values: r.slow.map(flip) },
      ],
      note: '底色为头动积分窗 30–190 ms · 原始方向以向右为正',
      stats: [
        ['头速 °/s', fmt(r.head[i]), mint],
        [invert ? '反转眼速 °/s' : '总眼速 °/s', fmt(flip(r.eye[i])), gold],
        ['去扫视增益', r.gain.toFixed(2), blue],
        ['未去扫视', r.unfiltered.toFixed(2)],
      ],
    });
    const note =
      r.peakCorrection === null
        ? hit.gain === 1
          ? '慢相已经完整补偿头动，模型无需额外扫视。'
          : '本例未加入扫视。头眼转角相加，仍有 ' + eyeText(Math.abs(r.residual)) + ' 的视线偏差。'
        : hit.correction === 'early'
          ? '冲动中的扫视也落在积分窗里。保留它会使增益看起来接近 1，遮住慢相补偿不足。'
          : '扫视在头动结束后才出现，落在积分窗外。两种算法结果相同。';
    put('tip', note);
    table(
      '头眼角位移对照',
      '先积分，再取眼动与头动转角之比的相反数。表中角度采用原始方向。',
      ['头转角', '眼动慢相转角', '扫视峰时', '去扫视增益', '未去扫视增益', '末端视线偏差'],
      [
        [
          eyeText(r.rotation),
          eyeText(-r.rotation * r.gain),
          r.peakCorrection === null ? '无扫视' : r.peakCorrection + ' ms',
          r.gain.toFixed(2),
          r.unfiltered.toFixed(2),
          eyeText(r.residual),
        ],
      ],
    );
    data = csv(
      [
        'time_ms',
        'head_deg_s',
        'eye_raw_deg_s',
        'slow_deg_s',
        'saccade_deg_s',
        'in_window',
        'gain',
        'unfiltered_gain',
      ],
      hitTimes.map((t, j) => [
        t,
        r.head[j],
        r.eye[j],
        r.slow[j],
        r.correction[j],
        Number(t >= onset && t <= offset),
        r.gain,
        r.unfiltered,
      ]),
    );
  }
  function renderCaloric() {
    const r = caloric(peaks);
    put('plot-title', '双温四项反应');
    put('plot-description', '峰值慢相速度，按右温、右冷、左温、左冷排列。');
    put('legend', '按眼震快相分组　·　青色右跳，紫色左跳');
    peaks.forEach((v, i) => {
      input('peak' + i).value = String(v);
      put('peak-value' + i, String(v));
      const bar = el('bar' + i);
      bar.style.width = v * 2.5 + '%';
      bar.style.background = beats[i] > 0 ? mint : violet;
      put('beat' + i, v ? (beats[i] > 0 ? '右跳 →' : '← 左跳') + '　' + v + '°/s' : '未引出');
    });
    const ear =
      r.side === null
        ? '不可计算'
        : !r.side
          ? '两耳相等'
          : pct(r.side) + (r.side > 0 ? ' · 左小' : ' · 右小');
    const bias =
      r.bias === null ? '不可计算' : !r.bias ? '两向相等' : (r.bias > 0 ? '右向 ' : '左向 ') + pct(r.bias);
    put('plot-note', '条长表示峰值大小，颜色与箭头表示快相方向。');
    el('readings').innerHTML = [
      ['右耳总和', r.right + '°/s'],
      ['左耳总和', r.left + '°/s'],
      ['耳侧差', ear],
      ['方向优势', bias],
    ]
      .map(([label, value]) => `<span>${label}<b>${value}</b></span>`)
      .join('');
    put(
      'tip',
      !r.total
        ? '四项总和为零，两个百分比都没有定义。'
        : `右跳 = 右温 + 左冷，左跳 = 右冷 + 左温。当前四项总和为 ${r.total}°/s。只看百分比会丢失反应大小。`,
    );
    table(
      '同一组反应，两种分法',
      '以右减左，分母均为四项总和。正的耳侧差表示左侧总量较小，正的方向优势表示右跳较强。',
      ['比较', '右侧 / 右跳', '左侧 / 左跳', '差值 ÷ 总量', '结果'],
      [
        ['按耳侧', r.right, r.left, `${r.right - r.left} ÷ ${r.total}`, ear],
        ['按方向', r.rightBeat, r.leftBeat, `${r.rightBeat - r.leftBeat} ÷ ${r.total}`, bias],
      ],
    );
    data = csv(
      [
        'condition',
        'peak_abs_spv_deg_s',
        'fast_direction',
        'total_deg_s',
        'right_minus_left_pct',
        'rightbeat_minus_leftbeat_pct',
      ],
      peaks.map((v, i) => [conditions[i], v, v ? direction(beats[i]) : '未引出', r.total, r.side, r.bias]),
    );
  }
  function renderVemp() {
    const neck = vemp.kind === 'c',
      r = evoked(vemp),
      index = pointer.vemp;
    cursor(vempTimes, index);
    const unit = r.normalize ? '' : ' μV';
    const pair = neck ? ['p13', 'n23'] : ['n10', 'p15'];
    const bound = neck ? (r.normalize ? 1 : 100) : 5;
    const values = (v: number | null) => (v === null ? '无效' : fmt(v, 2) + unit);
    put('polarity', '正电位向上');
    press('kind', vemp.kind);
    input('ratio').value = String(vemp.response * 100);
    put('ratio-out', fmt(vemp.response * 100) + '%');
    input('muscle').value = String(vemp.muscle);
    put('muscle-out', vemp.muscle + ' μV');
    input('correct').checked = vemp.corrected;
    el('neck').hidden = !neck;
    el('ocular-info').hidden = neck;
    chart({
      title: neck ? '颈肌 cVEMP' : '眼肌 oVEMP',
      unit: r.normalize ? '校正比值' : '振幅 · μV',
      xLabel: '时间 · ms',
      x: vempTimes,
      labels: [0, 5, 10, 15, 20, 25, 30, 35, 40],
      selected: index,
      y: scale(bound),
      choose,
      series: r.sides
        .filter((s) => s.valid)
        .map((s, i) => ({
          name: i ? '左耳刺激' : '右耳刺激',
          color: i ? blue : mint,
          dash: i ? '6 4' : '',
          values: s.values,
        })),
      markers: [r.first, r.second].map((v, j) => ({
        index: v * 2,
        name: pair[j],
        color: gold,
        below: neck ? j === 1 : j === 0,
      })),
      note: neck
        ? '同侧胸锁乳突肌记录 · 标记为右耳刺激的模型峰时'
        : '对侧眼下记录 · 标记为右耳刺激的模型峰时',
      stats: [
        ['右刺激峰峰值', values(r.sides[0].amplitude), mint],
        ['左刺激峰峰值', values(r.sides[1].amplitude), blue],
        ['不对称率', pct(r.asymmetry), gold],
        ['游标时间', vempTimes[index] + ' ms'],
      ],
    });
    put(
      'tip',
      !r.sides[1].valid
        ? '左侧无背景收缩，记录无效，不能用零作分母，也不能据此判断反应缺失。'
        : !neck
          ? '按刺激耳标记曲线，记录位置在对侧眼下。这里不做颈肌肌电校正。'
          : r.normalize
            ? '峰峰值除以各侧背景肌电。现在试着调节左侧肌电，观察校正后的曲线。'
            : '先保持两耳相对响应为 100%，只调左侧肌电，再打开校正比较两条曲线。',
    );
    table(
      '双侧记录对照',
      '峰峰值取两个极值之差。相同波形会重叠，表中列出每侧的读数。',
      ['刺激耳', '记录部位', '示例峰时', '背景肌电', '原始峰峰值', '图示峰峰值', '游标读数'],
      r.sides.map((s, i) => [
        i ? '左耳' : '右耳',
        s.site,
        s.amplitude ? pair.join(' / ') : '—',
        neck ? (i ? vemp.muscle : 100) + ' μV' : '—',
        s.raw === null ? '无效' : fmt(s.raw, 2) + ' μV',
        values(s.amplitude),
        s.valid ? values(s.values[index]) : '无效',
      ]),
    );
    data = csv(
      [
        'kind',
        'time_ms',
        'right_stimulus',
        'left_stimulus',
        'unit',
        'left_valid',
        'right_emg_uV',
        'left_emg_uV',
        'asymmetry_pct',
      ],
      vempTimes.map((t, i) => [
        vemp.kind + 'VEMP',
        t,
        r.sides[0].values[i],
        r.sides[1].valid ? r.sides[1].values[i] : null,
        r.normalize ? 'ratio' : 'uV',
        Number(r.sides[1].valid),
        neck ? 100 : null,
        neck ? vemp.muscle : null,
        r.asymmetry,
      ]),
    );
  }
  function renderPlot() {
    // The preset remains the reset target. Never label an edited trace with a conflicting preset name.
    const current = { nystagmus: nys, vhit: hit, caloric: peaks, vemp }[view];
    const matches = JSON.stringify(current) === JSON.stringify(examples[view][presets[view]][1]);
    sample.value = matches ? String(presets[view]) : 'custom';
    button('restore').title = '恢复示例「' + examples[view][presets[view]][0] + '」';
    if (view === 'nystagmus') renderEye();
    if (view === 'vhit') renderHit();
    if (view === 'caloric') renderCaloric();
    if (view === 'vemp') renderVemp();
  }
  function loadPreset(index: number) {
    stop();
    presets[view] = index;
    sample.value = String(index);
    switch (view) {
      case 'nystagmus':
        nys = { ...examples.nystagmus[index][1] };
        marks[0] = 50;
        marks[1] = 350;
        pointer.nystagmus = 70;
        break;
      case 'vhit':
        hit = { ...examples.vhit[index][1] };
        pointer.vhit = hit.correction === 'early' ? 82 : hit.correction === 'late' ? 127 : 55;
        invert = true;
        break;
      case 'caloric':
        peaks = structuredClone(examples.caloric[index][1]);
        break;
      case 'vemp':
        vemp = { ...examples.vemp[index][1] };
        pointer.vemp = vemp.kind === 'c' ? 26 : 20;
        break;
    }
    renderPlot();
  }
  function quiz() {
    const q = questions[view],
      a = answers[view];
    const score = views.filter((v) => answers[v] === questions[v].answer).length;
    put(
      'grade',
      `${views.indexOf(view) + 1} / 4　·　已答 ${Object.keys(answers).length} 题，答对 ${score} 题`,
    );
    put('prompt', q.prompt);
    el('answers').replaceChildren(
      ...q.options.map((label, i) => {
        const b = document.createElement('button');
        b.textContent = label;
        if (a !== undefined) {
          b.disabled = true;
          if (i === q.answer) {
            b.className = 'ok';
            b.textContent = '✓ ' + label;
          } else if (i === a) {
            b.className = 'over';
            b.textContent = '× ' + label;
          }
        }
        b.onclick = () => {
          answers[view] = i;
          quiz();
        };
        return b;
      }),
    );
    put(
      'explain',
      a === undefined
        ? '按题目给出的条件作答，可载入题图对照。'
        : (q.answer === a ? '答对了。' : '再看一下。') + q.why,
    );
    button('retry').disabled = a === undefined;
    put('next', view === 'vemp' ? '回到第一题' : '下一题 →');
  }
  function navigate() {
    const key = views.find((v) => location.hash === '#' + v);
    stop();
    view = key ?? (location.hash === '#challenge' ? view : 'nystagmus');
    buttons('page').forEach((a) =>
      a.dataset.page === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'),
    );
    buttons('for').forEach((s) => (s.hidden = s.dataset.for !== view));
    svg.style.display = view === 'caloric' ? 'none' : '';
    el('scrub').hidden = view === 'caloric';
    const custom = new Option('自定义', 'custom');
    custom.disabled = true;
    sample.replaceChildren(...examples[view].map(([label], i) => new Option(label, String(i))), custom);
    quiz();
    renderPlot();
  }
  function bind(key: string, handler: (value: string) => void) {
    buttons(key).forEach(
      (b) =>
        (b.onclick = () => {
          stop();
          handler(b.dataset[key]!);
          renderPlot();
        }),
    );
  }
  function slide(id: string, handler: (value: number) => void) {
    input(id).oninput = () => {
      stop();
      handler(Number(input(id).value));
      renderPlot();
    };
  }
  sample.onchange = () => loadPreset(Number(sample.value));
  button('restore').onclick = () => loadPreset(presets[view]);
  button('play').onclick = play;
  button('rewind').onclick = () => choose(0);
  input('cursor').oninput = () => choose(Number(input('cursor').value));
  bind('fast', (v) => (nys.fast = Number(v) as Direction));
  bind('period', (v) => (nys.period = Number(v)));
  slide('speed', (v) => (nys.speed = v));
  marks.forEach((_, i) => slide('point' + i, (v) => (marks[i] = v)));
  bind('turn', (v) => (hit.side = Number(v) as Direction));
  bind('invert', (v) => (invert = v === '1'));
  bind('correction', (v) => {
    hit.correction = v as Impulse['correction'];
    pointer.vhit = v === 'early' ? 82 : v === 'late' ? 127 : 55;
  });
  slide('gain', (v) => (hit.gain = v / 100));
  peaks.forEach((_, i) => slide('peak' + i, (v) => (peaks[i] = v)));
  bind('kind', (v) => {
    vemp.kind = v as Evoked['kind'];
    pointer.vemp = v === 'c' ? 26 : 20;
  });
  slide('ratio', (v) => (vemp.response = v / 100));
  slide('muscle', (v) => (vemp.muscle = v));
  input('correct').onchange = () => {
    vemp.corrected = input('correct').checked;
    renderPlot();
  };
  button('retry').onclick = () => {
    delete answers[view];
    quiz();
  };
  button('load-task').onclick = () => {
    loadPreset(questions[view].preset);
    el(view).scrollIntoView({ block: 'start' });
  };
  button('next').onclick = () => {
    const next = views[(views.indexOf(view) + 1) % views.length];
    history.pushState(null, '', '#' + next);
    navigate();
    el('challenge').scrollIntoView({ block: 'center' });
  };
  button('download').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\uFEFF', data], { type: 'text/csv;charset=utf-8' }));
    a.download = 'vestibular-' + view + '.csv';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  window.addEventListener('hashchange', navigate);
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  navigate();
}
