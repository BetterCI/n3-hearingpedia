import {
  frequencies,
  ears,
  earName,
  slots,
  cases,
  canCompare,
  createSession,
  bounded,
  select,
  same,
  latest,
  findMark,
  present,
  record,
  canRecord,
  nextLevel,
  remove,
  submit,
  results,
  differences,
  historyCSV,
  markText,
  actionName,
  describe,
  minLevel,
  maxLevel,
  type Ear,
  type Session,
} from '../lib/audiometry';
import { plot, pointAt, hertz, avgText, report, imageFile } from '../lib/audiogram';
import { initMasking } from './masking';

function download(name: string, data: string, type: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data], { type: type + ';charset=utf-8' }));
  link.download = 'audiometry-' + name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

// Optional monitor is a fixed, short digital sample, independent of simulated dB HL.
function monitor() {
  let ctx: AudioContext | undefined,
    osc: OscillatorNode | undefined,
    token = 0;
  function stop() {
    token++;
    if (osc) {
      osc.stop();
      osc.disconnect();
      osc = undefined;
    }
  }
  async function play(hz: number, ear: Ear) {
    stop();
    const ticket = token;
    const audio = (ctx ??= new AudioContext());
    await audio.resume();
    if (ticket !== token || document.hidden) return;
    const tone = audio.createOscillator();
    const gain = audio.createGain(),
      pan = audio.createStereoPanner();
    const now = audio.currentTime + 0.01;
    tone.frequency.value = hz;
    pan.pan.value = ear === 'R' ? 1 : -1;
    gain.gain
      .setValueAtTime(0, now)
      .linearRampToValueAtTime(0.024, now + 0.025)
      .setValueAtTime(0.024, now + 0.32)
      .linearRampToValueAtTime(0, now + 0.35);
    tone.connect(gain).connect(pan).connect(audio.destination);
    osc = tone;
    tone.onended = () => {
      if (tone === osc) osc = undefined;
      tone.disconnect();
    };
    tone.start(now);
    tone.stop(now + 0.36);
  }
  return { play, stop };
}

export function initRoom() {
  const $ = (id: string) => document.getElementById(id)!;
  const button = (id: string) => $(id) as HTMLButtonElement;
  const input = (id: string) => $(id) as HTMLInputElement;
  const text = (id: string, value: string) => ($(id).textContent = value);
  const room = $('pta'),
    graph = $('graph'),
    audio = monitor();
  const caseList = $('case') as HTMLSelectElement;
  const frequency = $('hz') as HTMLSelectElement;
  const cells = Array.from(room.querySelectorAll<HTMLButtonElement>('[data-ear][data-hz]'));
  const practices = cases.map((_, i) => createSession('practice', i));
  const pick = () => Math.floor(Math.random() * cases.length);
  let exam = createSession('exam', pick()),
    s: Session = practices[0];
  let pending = false,
    demo = false,
    timer = 0;
  const compact = matchMedia('(max-width:650px), (min-width:831px) and (max-width:975px)');
  const position = () => earName[s.ear] + ' · ' + hertz(s.hz) + ' Hz';
  const showChart = () => {
    graph.innerHTML = plot(s, compact.matches);
  };
  compact.addEventListener('change', showChart);

  function renderReview() {
    const shown = canCompare(s),
      full = s.marks.length === slots.length;
    $('review').hidden = !shown;
    if (!shown) {
      text('diff', '');
      text('score', '');
      text('interpretation', '');
      return;
    }
    const rows = differences(s),
      result = results(s);
    text('review-title', s.submitted ? '考核结果' : '参考对照');
    text('score', full ? result.score + ' / 100 分' : result.hits + ' / ' + s.marks.length + ' 个记录符合');
    text('interpretation', cases[s.caseId].review + ' 蓝、红虚线方框对应参考值。');
    $('diff').innerHTML =
      '<table><thead><tr><th>Hz</th>' +
      frequencies.map((f) => '<th>' + f + '</th>').join('') +
      '</tr></thead><tbody>' +
      ears
        .map(
          (ear) =>
            '<tr><th>' +
            earName[ear] +
            '</th>' +
            frequencies
              .map((hz) => {
                const d = rows.find((r) => same(r, { ear, hz }))!;
                const delta = !d.mark
                  ? '—'
                  : d.diff !== null
                    ? (d.diff > 0 ? '+' : '') + d.diff
                    : d.correct
                      ? 'NR ✓'
                      : '复核';
                return (
                  '<td class="' +
                  (!d.mark ? '' : d.correct ? 'good' : 'off') +
                  '">' +
                  delta +
                  '<small>参考 ' +
                  (d.ref ?? 'NR') +
                  '</small></td>'
                );
              })
              .join('') +
            '</tr>',
        )
        .join('') +
      '</tbody></table>';
  }
  function renderLog() {
    if (!($('history') as HTMLDetailsElement).open) return;
    $('log').innerHTML = s.log.length
      ? s.log
          .map(
            (e, i) =>
              '<tr><td>' +
              (i + 1) +
              '</td><td>' +
              actionName[e.kind] +
              '</td><td>' +
              earName[e.ear] +
              '</td><td>' +
              e.hz +
              '</td><td>' +
              e.level +
              '</td><td>' +
              describe(e) +
              '</td></tr>',
          )
          .reverse()
          .join('')
      : '<tr><td colspan="6">给声后会在这里保留每一次操作。</td></tr>';
  }
  function render() {
    if ($('basic-room').hidden) return;
    const practice = s.mode === 'practice',
      locked = s.submitted,
      busy = pending || demo;
    const known = practice || locked;
    const t = latest(s),
      existing = findMark(s),
      count = s.marks.length,
      full = count === slots.length;
    const active = pending ? 'wait' : t ? (t.heard ? 'yes' : 'no') : 'ready';
    $('practice').setAttribute('aria-pressed', String(practice));
    $('exam').setAttribute('aria-pressed', String(!practice));
    $('case-label').hidden = !practice;
    $('blind').hidden = practice;
    text('blind', locked ? cases[s.caseId].title : '匿名病例');
    text('restart', practice ? '重新练习' : '换题重考');
    text(
      'context',
      known ? cases[s.caseId].context : '独立完成双耳 12 个频点。提交后显示病例、参考听力图与成绩。',
    );
    $('overlay').hidden = !practice;
    input('reveal').checked = practice && s.reveal;
    $('cursor-legend').hidden = locked;
    text('tip', canCompare(s) ? '虚线方框为参考点 · 箭头为 NR' : '点击图中位置可调节频率与声级');
    graph.classList.toggle('locked', busy || locked);
    showChart();
    cells.forEach((b) => {
      const hz = Number(b.dataset.hz),
        ear = b.dataset.ear as Ear;
      const m = findMark(s, { ear, hz });
      b.textContent = markText(m);
      b.setAttribute('aria-pressed', String(same(s, { ear, hz })));
      b.setAttribute(
        'aria-label',
        earName[ear] + hz + ' Hz ' + (m ? (m.nr ? '上限无反应' : m.level + ' dB HL') : '未测'),
      );
      b.disabled = busy;
    });
    text('completion', '已记录 ' + count + ' / ' + slots.length);
    ($('progress') as HTMLProgressElement).value = count;
    button('remove').disabled = busy || locked || !existing;
    button('remove').hidden = locked;
    $('right-ear').setAttribute('aria-pressed', String(s.ear === 'R'));
    $('left-ear').setAttribute('aria-pressed', String(s.ear === 'L'));
    for (const id of ['right-ear', 'left-ear']) button(id).disabled = busy;
    $('subject').dataset.side = s.ear;
    $('subject').dataset.state = active;
    frequency.value = String(s.hz);
    frequency.disabled = busy;
    button('lower-hz').disabled = busy || s.hz === frequencies[0];
    button('raise-hz').disabled = busy || s.hz === frequencies.at(-1);
    input('level').value = String(s.level);
    input('level').disabled = busy || locked;
    button('lower').disabled = busy || locked || s.level === minLevel;
    button('raise').disabled = busy || locked || s.level === maxLevel;
    text('db', String(s.level));
    text('position', position());
    text(
      'reaction',
      locked
        ? '考核已提交'
        : pending
          ? '正在给声…'
          : t
            ? (t.heard ? '有应答' : '无应答') + ' · ' + t.level + ' dB HL'
            : '等待给声',
    );
    button('play').disabled = busy || locked;
    button('record').disabled = busy || !canRecord(s);
    text('record', t && !t.heard && t.level === maxLevel ? '记录无反应' : existing ? '更新听阈' : '记录听阈');
    $('apply').hidden = true;
    if (locked) text('instruction', '本次记录已锁定，可查看对照和下载报告。');
    else if (demo) text('instruction', '正在演示搜索。观察每次应答怎样改变下一次给声级。');
    else if (pending) text('instruction', '正在等待模拟应答。');
    else if (!practice)
      text(
        'instruction',
        full ? '全部频点已记录，可以复核或提交。' : '已记录 ' + count + ' 个频点。请根据应答判断是否记录。',
      );
    else if (!t)
      text(
        'instruction',
        existing
          ? '该点已记录 ' + markText(existing) + '。重新给声可修改，也可点击记录表换点。'
          : '点击「给声」开始，或演示本频点的搜索过程。',
      );
    else {
      const next = nextLevel(t);
      const hint =
        next === null
          ? t.heard
            ? '同级上升应答已达两次，可记录听阈。'
            : '上限仍无应答，请记录无反应。'
          : t.heard
            ? (t.ascending ? '第一次上升命中。' : '有应答。') + '建议下降 10 dB。'
            : '无应答，建议上升 5 dB。';
      text('instruction', hint);
      if (next !== null) {
        button('apply').hidden = false;
        text('apply', '调至 ' + next + ' dB');
      }
    }
    button('demo').hidden = !practice;
    button('demo').disabled = pending && !demo;
    text('demo', demo ? '停止演示' : '演示当前频点');
    button('submit').hidden = practice || locked;
    button('submit').disabled = busy || !full;
    const r = results(s);
    text(
      'stats',
      '给声 ' +
        r.presentations +
        ' 次　重复确认 ' +
        r.repeated +
        ' / ' +
        r.measured +
        ' 个听阈　·　三频平均　右耳 ' +
        avgText(s, 'R') +
        '　左耳 ' +
        avgText(s, 'L') +
        ' dB HL',
    );
    text('entries', String(s.log.length));
    for (const id of ['csv', 'report', 'svg']) button(id).disabled = !s.log.length || busy;
    renderReview();
    renderLog();
  }
  function cancel() {
    clearTimeout(timer);
    pending = demo = false;
    audio.stop();
  }
  function changeSession(next: Session) {
    cancel();
    s = next;
    text('notice', '');
    render();
  }
  function change(ear: Ear, hz: number, level?: number) {
    if (pending || demo) return;
    text('notice', '');
    select(s, ear, hz, level);
    render();
  }
  function adjust(value: number) {
    if (!s.submitted) change(s.ear, s.hz, value);
  }
  function shift(dir: number) {
    const hz = frequencies[frequencies.indexOf(s.hz) + dir];
    if (hz) change(s.ear, hz);
  }
  function play() {
    if (pending || s.submitted || document.hidden) return;
    pending = true;
    text('notice', '');
    render();
    if (input('monitor').checked)
      void audio.play(s.hz, s.ear).catch(() => {
        input('monitor').checked = false;
        text('notice', '监听不可用，已切换为静音模拟。');
      });
    timer = window.setTimeout(() => {
      const trial = present(s)!;
      pending = false;
      const next = nextLevel(trial);
      if (demo && next !== null) {
        timer = window.setTimeout(() => {
          s.level = next;
          play();
        }, 510);
      } else demo = false;
      render();
    }, 420);
  }
  const advanced = initMasking(download);
  const intro = $('room-intro').textContent!;
  function switchRoom(enabled: boolean, next = s) {
    cancel();
    advanced.stop();
    $('basic-room').hidden = enabled;
    $('mask-room').hidden = !enabled;
    $('masking').setAttribute('aria-pressed', String(enabled));
    $('method-link').setAttribute('href', enabled ? '#m-method' : '#guide');
    room.querySelector('.jump')!.setAttribute('href', enabled ? '#m-instrument' : '#instrument');
    text('room-intro', enabled ? '逐级改变对侧掩蔽，比较同一耳、同一频率的气导与骨导结果。' : intro);
    if (enabled) {
      for (const id of ['practice', 'exam']) $(id).setAttribute('aria-pressed', 'false');
      advanced.render();
    } else changeSession(next);
  }
  function openRoom(enabled: boolean, next = s) {
    const url = new URL(location.href);
    url.hash = enabled ? 'masking' : '';
    history.replaceState(null, '', url);
    switchRoom(enabled, next);
  }
  $('practice').onclick = () => openRoom(false, practices[Number(caseList.value)]);
  $('exam').onclick = () => openRoom(false, exam);
  $('masking').onclick = () => openRoom(true);
  const advancedHash = () => ['#masking', '#m-method', '#m-instrument'].includes(location.hash);
  window.addEventListener('hashchange', () => {
    if (advancedHash() !== $('basic-room').hidden) switchRoom(advancedHash());
  });
  caseList.onchange = () => changeSession(practices[Number(caseList.value)]);
  $('restart').onclick = () => {
    if (s.log.length && !window.confirm('将清空当前的全部记录。确定重新开始吗？')) return;
    if (s.mode === 'exam') {
      const other = (s.caseId + 1 + Math.floor(Math.random() * (cases.length - 1))) % cases.length;
      exam = createSession('exam', other);
      changeSession(exam);
    } else {
      practices[s.caseId] = createSession('practice', s.caseId);
      changeSession(practices[s.caseId]);
    }
  };
  input('monitor').onchange = () => {
    if (!input('monitor').checked) audio.stop();
    text('notice', input('monitor').checked ? '请先调低音量。监听音仅提示频率与耳别。' : '');
  };
  $('right-ear').onclick = () => change('R', s.hz);
  $('left-ear').onclick = () => change('L', s.hz);
  frequency.onchange = () => change(s.ear, Number(frequency.value));
  $('lower-hz').onclick = () => shift(-1);
  $('raise-hz').onclick = () => shift(1);
  input('level').oninput = () => adjust(input('level').valueAsNumber);
  $('lower').onclick = () => adjust(s.level - 5);
  $('raise').onclick = () => adjust(s.level + 5);
  $('apply').onclick = () => {
    const t = latest(s);
    if (t) adjust(nextLevel(t) ?? s.level);
  };
  $('play').onclick = play;
  $('demo').onclick = () => {
    if (demo) {
      cancel();
      render();
      return;
    }
    if (s.mode !== 'practice' || pending) return;
    demo = true;
    play();
  };
  $('record').onclick = () => {
    const mark = record(s);
    if (mark) {
      text(
        'notice',
        earName[mark.ear] +
          ' ' +
          hertz(mark.hz) +
          ' Hz 已记录 ' +
          (mark.nr ? '无反应' : mark.level + ' dB HL') +
          '。',
      );
      render();
      if (s.mode === 'practice' && s.marks.length === slots.length) {
        s.reveal = true;
        render();
        $('review').focus();
      }
    }
  };
  $('remove').onclick = () => {
    remove(s);
    text('notice', '已删除当前点，可重新给声。');
    render();
  };
  $('submit').onclick = () => {
    if (!window.confirm('提交后将显示参考结果，并锁定本次记录。确认提交吗？')) return;
    if (submit(s)) {
      text('notice', '');
      render();
      $('review').focus();
    }
  };
  input('reveal').onchange = () => {
    s.reveal = input('reveal').checked;
    render();
  };
  $('history').ontoggle = renderLog;
  cells.forEach((b) => (b.onclick = () => change(b.dataset.ear as Ear, Number(b.dataset.hz))));
  graph.onclick = (e) => {
    if (s.submitted) return;
    const box = graph.querySelector('svg')!.getBoundingClientRect();
    const p = pointAt(
      (e.clientX - box.left) / box.width,
      (e.clientY - box.top) / box.height,
      compact.matches,
    );
    if (p) change(s.ear, p.hz, p.level);
  };
  document.addEventListener('keydown', (e) => {
    if ($('basic-room').hidden) return;
    if (e.altKey || e.metaKey || e.ctrlKey || pending || demo || s.submitted) return;
    const focused = e.target as HTMLElement;
    if (focused.closest('input,select,textarea,summary,a,[contenteditable]')) return;
    if (e.code === 'Space' && !focused.closest('button')) {
      e.preventDefault();
      if (!e.repeat) play();
    }
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') shift(e.key === 'ArrowRight' ? 1 : -1);
      else adjust(bounded(s.level + (e.key === 'ArrowUp' ? 5 : -5)));
    }
  });
  $('svg').onclick = () => download('chart.svg', imageFile(s), 'image/svg+xml');
  $('csv').onclick = () => download('history.csv', historyCSV(s), 'text/csv');
  $('report').onclick = () => download('report.html', report(s), 'text/html');
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancel();
      render();
    }
  });
  window.addEventListener('pagehide', cancel);
  caseList.value = '0';
  input('monitor').checked = false;
  switchRoom(advancedHash());
}
