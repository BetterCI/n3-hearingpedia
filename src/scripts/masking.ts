import { cases, ears, earName, type Ear } from '../lib/audiometry';
import {
  boneFrequencies,
  ceiling,
  paths,
  pathName,
  opposite,
  key,
  runFor,
  ladder,
  model,
  trial,
  nextProbe,
  save,
  automatic,
  plateau,
  nextMask,
  gap,
  maskText,
  pointText,
  phaseName,
  completed,
  exportCSV,
  type Task,
  type Probe,
  type Book,
  type Path,
} from '../lib/masking';
import { pairedPlot, maskPlot, maskIndex, maskingReport, symbolGuide } from '../lib/masking-figures';

export function initMasking(download: (filename: string, value: string, type: string) => void) {
  const $ = (id: string) => document.getElementById('m-' + id)!;
  const button = (id: string) => $(id) as HTMLButtonElement;
  const select = (id: string) => $(id) as HTMLSelectElement;
  const input = (id: string) => $(id) as HTMLInputElement;
  const text = (id: string, value: string) => ($(id).textContent = value);
  const pressed = (id: string, on: boolean) => $(id).setAttribute('aria-pressed', String(on));
  const compact = matchMedia('(max-width:650px), (min-width:831px) and (max-width:975px)');
  const book: Book = new Map();
  let task: Task = { caseId: 4, ear: 'L', hz: 1000, path: 'bone' };
  let index = 0,
    gram = false,
    running = false,
    handle = 0,
    level = 30,
    probes: Probe[] = [];
  let message = '';
  const run = () => runFor(book, task);
  const masks = () => ladder(task);
  const current = () => masks()[index];
  const record = () => run().points.find((p) => p.mask === current());
  const condition = () =>
    earName[task.ear] + ' · ' + task.hz.toLocaleString('en-US') + ' Hz · ' + pathName[task.path];
  function resetProbes() {
    level = 30;
    probes = [];
    message = '';
  }
  function draw() {
    $('figure').innerHTML = gram
      ? pairedPlot(book, task, compact.matches)
      : maskPlot(run(), current(), input('guide').checked, compact.matches);
  }
  function progress() {
    return ears
      .map((ear) =>
        paths
          .map((path) => {
            return (
              '<tr><th scope="row">' +
              earName[ear].slice(0, 1) +
              pathName[path] +
              '</th>' +
              boneFrequencies
                .map((hz) => {
                  const k = key({ ...task, ear, hz, path }),
                    r = book.get(k),
                    band = plateau(r);
                  const value = band
                    ? String(band.level)
                    : r?.points.length
                      ? nextMask(r) === undefined
                        ? '未确认'
                        : r.points.length + ' 级'
                      : '—';
                  return (
                    '<td><button data-m-side="' +
                    ear +
                    '" data-m-path="' +
                    path +
                    '" data-m-hz="' +
                    hz +
                    '" aria-pressed="' +
                    (k === key(task)) +
                    '" aria-label="' +
                    earName[ear] +
                    hz +
                    ' Hz ' +
                    pathName[path] +
                    ' ' +
                    value +
                    '">' +
                    value +
                    '</button></td>'
                  );
                })
                .join('') +
              '</tr>'
            );
          })
          .join(''),
      )
      .join('');
  }
  function manual() {
    const last = probes.at(-1);
    const suggestion = last ? nextProbe(task, last) : null;
    input('level').max = String(ceiling[task.path]);
    input('level').value = String(level);
    text('db', level + ' dB HL');
    button('next').disabled = running || suggestion === null || suggestion === level;
    text('next', suggestion !== null ? '调至 ' + suggestion + ' dB' : '按建议调级');
    text(
      'reaction',
      message || '有应答下降 10 dB，无应答上升 5 dB。当前上限 ' + ceiling[task.path] + ' dB HL。',
    );
  }
  function render() {
    const data = run(),
      band = plateau(data),
      row = record(),
      mask = current();
    const ready = completed(book, task.caseId);
    const complete = nextMask(data) === undefined;
    const pair = gap(book, task);
    const first = !ready.length;
    select('case').value = String(task.caseId);
    select('hz').value = String(task.hz);
    text(
      'goal',
      first
        ? '先测未掩蔽基线，再逐级提高对侧噪声。两种途径都确认后查看气骨导差。'
        : condition() +
            '　' +
            (pair !== null
              ? '已完成同耳气骨导对照。'
              : band
                ? '已确认。切换给声途径继续对照。'
                : complete
                  ? '量程内未找到平台，可切换条件对照。'
                  : '请查找三个连续稳定的复测值。'),
    );
    pressed('r', task.ear === 'R');
    pressed('l', task.ear === 'L');
    pressed('air', task.path === 'air');
    pressed('bone', task.path === 'bone');
    pressed('gram', gram);
    pressed('curve', !gram);
    $('key').hidden = $('prediction').hidden = gram;
    $('figure').classList.toggle('m-paired', gram);
    draw();
    text(
      'explain',
      gram
        ? symbolGuide
        : input('guide').checked
          ? '虚线为预测，彩色点为复测值。点击图中位置可换级。'
          : '彩色点为复测值。横轴「关」表示未掩蔽，点击图中位置可换级。',
    );
    const { direct, cross, threshold } = model(task, mask);
    const source =
      threshold > ceiling[task.path]
        ? '两条路径都超出量程'
        : direct === cross
          ? '两侧同级，无法区分'
          : direct < cross
            ? '测试耳先应答'
            : '对侧耳先应答';
    $('paths').hidden = gram || (!row && !input('guide').checked);
    text(
      'paths',
      earName[task.ear] +
        '路径 ' +
        direct +
        '　' +
        earName[opposite(task.ear)] +
        '路径 ' +
        cross +
        ' dB HL　·　' +
        source,
    );
    for (const path of paths)
      text(path + '-result', String(plateau(book.get(key({ ...task, path })))?.level ?? '—'));
    text('gap', String(pair ?? '—'));
    text(
      'summary',
      condition() +
        '　' +
        (band
          ? '平台 ' + band.start + '–' + band.end + ' dB EML'
          : complete
            ? '平台未确认，保留测量限制。'
            : '平台待确认'),
    );
    text('opposite', earName[opposite(task.ear)] + '掩蔽');
    text('eml', mask === null ? '关闭' : mask + ' dB EML');
    input('step').max = String(masks().length - 1);
    input('step').value = String(index);
    input('step').setAttribute('aria-valuetext', $('eml').textContent!);
    button('down').disabled = running || !index;
    button('up').disabled = running || index === masks().length - 1;
    button('clear').disabled = running || !row;
    button('measure').disabled = running;
    for (const id of ['step', 'level']) input(id).disabled = running;
    button('play').disabled = running;
    $('state').dataset.phase = row?.phase ?? '';
    text(
      'state',
      row
        ? (row.nr ? 'NR · 上限 ' + row.level : row.level + ' dB HL') + '　' + phaseName[row.phase]
        : mask === null
          ? '未掩蔽基线'
          : '当前级尚未测量',
    );
    const hint = running
      ? '正在逐级复测，可随时停止。'
      : row?.nr
        ? '上限无应答，本级无法用于确认平台。'
        : row?.phase === 'over'
          ? '对侧噪声已影响测试耳，该点不参与平台确认。'
          : row?.phase === 'under'
            ? '对侧耳仍可先听到测试音，试着提高掩蔽级。'
            : row?.phase === 'baseline'
              ? '这是参考起点。可增加一级掩蔽或启动逐级演示。'
              : band
                ? '已确认平台，可切换气骨导或继续观察更高掩蔽级。'
                : complete
                  ? '量程内没有足够的稳定点，不能据此确定耳别阈值。'
                  : '测当前级或启动逐级演示，观察阈值如何变化。';
    text('hint', hint);
    text('scan', running ? '停止演示' : band ? '重放平台演示' : complete ? '重新演示' : '逐级演示');
    text('measure', row ? '重测当前级' : '测当前级');
    text('other', '切换到' + (task.path === 'bone' ? '气导' : '骨导') + ' →');
    manual();
    text(
      'count',
      '已确认 ' +
        ready.filter((r) => plateau(r)).length +
        ' / 20 组　·　' +
        ready.reduce((n, r) => n + r.points.length, 0) +
        ' 个测量记录',
    );
    $('grid').innerHTML = progress();
    text('log-title', condition() + ' · 复测明细（' + data.points.length + '）');
    $('rows').innerHTML =
      data.points
        .map(
          (p) =>
            '<tr><td>' +
            maskText(p.mask) +
            '</td><td>' +
            (p.nr ? 'NR @ ' + p.level : pointText(p)) +
            '</td><td>' +
            phaseName[p.phase] +
            '</td><td>' +
            p.probes.length +
            '</td></tr>',
        )
        .join('') || '<tr><td colspan="4">测量完成后显示明细。</td></tr>';
    for (const id of ['report', 'csv', 'svg']) button(id).disabled = first || running;
  }
  function stop() {
    clearTimeout(handle);
    running = false;
  }
  function choose(change: Partial<Task>) {
    stop();
    resetProbes();
    task = { ...task, ...change };
    const first = nextMask(run());
    index = first === undefined || plateau(run()) ? 0 : masks().indexOf(first);
    gram = false;
    render();
  }
  function pick(i: number) {
    if (running || i < 0 || i >= masks().length) return;
    resetProbes();
    index = i;
    render();
  }
  function scan() {
    if (running) {
      stop();
      render();
      return;
    }
    const data = run();
    gram = false;
    resetProbes();
    running = true;
    // Replay from a separate working copy so cancelling a replay never destroys completed levels.
    const working = { task: { ...task }, points: [] as typeof data.points };
    const tick = () => {
      if (!running || document.hidden) {
        stop();
        render();
        return;
      }
      const m = nextMask(working);
      if (m === undefined) {
        stop();
        render();
        return;
      }
      index = masks().indexOf(m);
      const reading = automatic(working, m);
      save(data, m, reading.probes);
      if (plateau(working) || nextMask(working) === undefined) stop();
      render();
      if (running) handle = window.setTimeout(tick, 680);
    };
    tick();
  }
  $('curve').onclick = () => {
    gram = false;
    render();
  };
  $('gram').onclick = () => {
    gram = true;
    render();
  };
  $('guide').onchange = render;
  $('figure').onclick = (e) => {
    if (gram) return;
    const box = $('figure').querySelector('svg')!.getBoundingClientRect();
    pick(maskIndex((e.clientX - box.left) / box.width, masks().length, compact.matches));
  };
  $('case').onchange = () => choose({ caseId: Number(select('case').value) });
  $('hz').onchange = () => choose({ hz: Number(select('hz').value) });
  $('r').onclick = () => choose({ ear: 'R' });
  $('l').onclick = () => choose({ ear: 'L' });
  $('air').onclick = () => choose({ path: 'air' });
  $('bone').onclick = () => choose({ path: 'bone' });
  $('other').onclick = () => choose({ path: task.path === 'air' ? 'bone' : 'air' });
  input('step').oninput = () => pick(input('step').valueAsNumber);
  $('down').onclick = () => pick(index - 1);
  $('up').onclick = () => pick(index + 1);
  $('scan').onclick = scan;
  $('measure').onclick = () => {
    resetProbes();
    const p = automatic(run(), current());
    message = '自动搜索完成，共给声 ' + p.probes.length + ' 次。';
    render();
  };
  $('clear').onclick = () => {
    run().points = run().points.filter((p) => p.mask !== current());
    resetProbes();
    render();
  };
  input('level').oninput = () => {
    level = input('level').valueAsNumber;
    manual();
  };
  $('next').onclick = () => {
    const last = probes.at(-1);
    if (last) level = nextProbe(task, last) ?? level;
    manual();
  };
  $('play').onclick = () => {
    const p = trial(task, current(), level, probes);
    const done = save(run(), current(), probes);
    message =
      level +
      ' dB HL · ' +
      (p.heard ? '有应答' : '无应答') +
      (p.hit ? ' · 上升命中 ' + p.repeats + ' 次' : '');
    if (done) {
      message += '。本级已保存。';
      probes = [];
    }
    render();
  };
  $('grid').onclick = (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-m-hz]');
    if (b) choose({ ear: b.dataset.mSide as Ear, hz: Number(b.dataset.mHz), path: b.dataset.mPath as Path });
  };
  $('reset').onclick = () => {
    if (
      completed(book, task.caseId).length &&
      !confirm('清除本病例所有气骨导与掩蔽记录？其他病例及基础练习不受影响。')
    )
      return;
    for (const [id, r] of book) if (r.task.caseId === task.caseId) book.delete(id);
    choose({});
  };
  button('csv').onclick = () => download('masking.csv', exportCSV(book, task.caseId), 'text/csv');
  button('report').onclick = () => download('masking.html', maskingReport(book, task), 'text/html');
  button('svg').onclick = () => {
    const svg = pairedPlot(book, task).replace(
      '</svg>',
      '<text x="22" y="309" font-size="12" fill="white">虚拟教学 · ' +
        cases[task.caseId].title +
        '　右红 / 左蓝　气导 ○ × △ □　骨导 〈 〉 [ ]　单位 Hz</text></svg>',
    );
    download('air-bone.svg', svg, 'image/svg+xml');
  };
  compact.addEventListener('change', draw);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop();
      render();
    }
  });
  window.addEventListener('pagehide', stop);
  render();
  return { stop, render };
}
