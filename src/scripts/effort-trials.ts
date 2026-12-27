import {
  empty,
  kind,
  roles,
  deadline,
  listSize,
  visualResult,
  type Side,
  type Run,
  type Step,
  type Row,
} from '../lib/listening-effort';
import { render, stereo, length } from '../lib/speech-in-noise-audio';
import { fs } from '../lib/studio/core';
import type { player } from './studio-audio';

export const el = (id: string) => document.getElementById('le-' + id)!;
export const btn = (id: string) => el(id) as HTMLButtonElement;
export const text = (id: string, s: string) => (el(id).textContent = s);
export const buttons = (selector: string) =>
  document.querySelectorAll<HTMLButtonElement>('#effort [data-' + selector + ']');
export const press = (b: HTMLElement, on: boolean) => b.setAttribute('aria-pressed', String(on));
const duration = (length * 1000) / fs;

export function trials(audio: ReturnType<typeof player>, finish: (practice: boolean, message: string) => void) {
  let run: Run,
    current: Step,
    bank: Float32Array,
    practice = false;
  let pending: Row[] = [],
    answer = empty();
  let phase: 'idle' | 'ready' | 'playing' | 'answer' | 'recall' = 'idle';
  let ticket = 0,
    frame = 0,
    onset: number | null = null;
  const progress = el('progress') as HTMLProgressElement;
  function stop() {
    ticket++;
    phase = 'idle';
    pending = [];
    cancelAnimationFrame(frame);
    audio.stop();
  }
  function leave(message = '') {
    stop();
    finish(practice, message);
  }
  function pause() {
    if (phase === 'idle') return;
    leave(
      practice
        ? '练习已结束，没有写入实验记录。'
        : '已暂停。' + (run.plan.task === 'recall' ? '未完成的三组会从本串开头重做。' : '未提交的组将重新开始。'),
    );
  }
  function ready() {
    const i = run.rows.length + pending.length;
    phase = 'ready';
    current = run.steps[i];
    answer = empty();
    onset = null;
    const role = kind(current);
    progress.max = run.steps.length;
    progress.value = i;
    text(
      'step',
      (practice ? '练习 · ' : '') +
        '第 ' +
        (i + 1) +
        ' / ' +
        run.steps.length +
        ' 组' +
        (run.plan.task === 'recall' ? ' · 本串 ' + (pending.length + 1) + ' / ' + listSize : ''),
    );
    text('rule', roles[role]);
    text('symbol', current.cue ? '＋' : '•••');
    text(
      'hint',
      role === 'visual'
        ? '本组无声，看到箭头就按对应方向'
        : role === 'both'
          ? '优先听数字，看到箭头立即按方向，播完再答数字'
          : run.plan.task === 'recall'
            ? '听完输入三个数字，并记住末位'
            : '听完再按顺序输入三个数字',
    );
    el('response').hidden = true;
    el('arrows').hidden = !current.cue;
    buttons('side').forEach((b) => {
      b.disabled = true;
      press(b, false);
    });
    btn('play').hidden = false;
    text('play', role === 'visual' ? '开始看箭头' : role === 'both' ? '开始双任务' : '播放这一组');
    btn('play').focus({ preventScroll: true });
    const box = el('trial').getBoundingClientRect();
    if (box.bottom > innerHeight || box.top < 75)
      el('trial').scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  function start(r: Run, sounds: Float32Array, isPractice: boolean) {
    stop();
    run = r;
    bank = sounds;
    practice = isPractice;
    text('pause', practice ? '退出练习' : '暂停');
    ready();
  }
  function respond(side: Side) {
    if (phase !== 'playing' || !current.cue || answer.press) return;
    const ms = onset === null ? null : Math.round(performance.now() - onset);
    if (ms !== null && ms > deadline) return;
    answer.press = { side, ms };
    buttons('side').forEach((b) => press(b, b.dataset.side === side));
    text('symbol', '·');
    text('hint', current.speech ? '方向已记录，请继续听' : '方向已记录');
  }
  buttons('side').forEach((b) => {
    b.onpointerdown = (e) => {
      if (e.button === 0) respond(b.dataset.side as Side);
    };
    b.onclick = (e) => {
      if (e.detail === 0) respond(b.dataset.side as Side);
    };
  });

  async function play() {
    if (phase !== 'ready') return;
    const id = ++ticket;
    phase = 'playing';
    btn('play').hidden = true;
    buttons('side').forEach((b) => (b.disabled = false));
    text('hint', current.cue ? '看中央的箭头，用左右方向键或下方按钮回答' : '正在播放，请听完再回答');
    function fail() {
      if (id === ticket) leave('未能完整播放声音，本组不计分。请检查声音权限后重试。');
    }
    function end() {
      if (id !== ticket) return;
      cancelAnimationFrame(frame);
      if (current.cue && !answer.press && (onset === null || performance.now() - onset < deadline)) {
        leave('箭头未完整呈现，本组不计分。请保持页面可见再试。');
        return;
      }
      if (!current.speech) commit();
      else enterAnswer(false);
    }
    const time = performance.now();
    if (current.speech) {
      try {
        const sound = stereo(render(bank, current.speech));
        if (!(await audio.play(sound, 1, (ok) => (ok ? end() : fail())))) {
          fail();
          return;
        }
      } catch {
        fail();
        return;
      }
    }
    if (id !== ticket || !current.cue) return;
    function tick() {
      if (id !== ticket || phase !== 'playing') return;
      const now = performance.now();
      const elapsed = current.speech ? audio.elapsed() * 1000 : now - time;
      if (onset === null && elapsed >= current.cue!.delay) {
        onset = now;
        if (!answer.press) text('symbol', current.cue!.side === 'left' ? '←' : '→');
      }
      if (onset !== null && now - onset > deadline && !answer.press) {
        text('symbol', '·');
        text('hint', current.speech ? '方向作答已结束，请继续听' : '方向作答已结束');
      }
      if (!current.speech && elapsed >= duration) {
        end();
        return;
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  function drawAnswer() {
    const s = phase === 'recall' ? answer.recall : answer.answer;
    text('symbol', [...s.padEnd(3, '_')].join(' '));
    btn('submit').disabled = s.length !== 3 || (run.plan.task === 'rating' && answer.rating === null);
    btn('undo').disabled = !s;
    buttons('key').forEach((b) => (b.disabled = s.length === 3));
    buttons('rate').forEach((b) => press(b, answer.rating === Number(b.dataset.rate)));
  }
  function enterAnswer(recall: boolean) {
    phase = recall ? 'recall' : 'answer';
    el('response').hidden = false;
    el('arrows').hidden = true;
    el('scale').hidden = run.plan.task !== 'rating';
    text('rule', recall ? '回忆刚才三组的末位数字' : '按顺序输入刚听到的三个数字');
    text('hint', recall ? '从第一组到第三组，按原顺序回答' : '可以重复选择，没听清的位选“不确定”');
    text(
      'submit',
      recall
        ? '提交回忆'
        : run.plan.task === 'recall' && pending.length === listSize - 1
          ? '提交并回忆末位'
          : '提交回答',
    );
    drawAnswer();
    if (el('response').getBoundingClientRect().bottom > innerHeight)
      el('stage').scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  function select(d: string) {
    if (phase !== 'recall' && phase !== 'answer') return;
    const k = phase === 'recall' ? 'recall' : 'answer';
    answer[k] = d ? (answer[k] + d).slice(0, 3) : answer[k].slice(0, -1);
    drawAnswer();
  }
  function commit() {
    if (run.plan.task !== 'recall') run.rows.push({ ...current, ...answer });
    else if (phase !== 'recall') {
      pending.push({ ...current, ...answer });
      if (pending.length === listSize) {
        enterAnswer(true);
        return;
      }
    } else {
      // Commit a recall list atomically. A pause can never score an unfinished list.
      pending.forEach((r, i) => run.rows.push({ ...r, recall: answer.recall[i] }));
      pending = [];
    }
    if (run.rows.length < run.steps.length) {
      ready();
      return;
    }
    if (!practice) {
      leave();
      return;
    }
    const r = run.rows[0];
    const result = visualResult(r);
    const feedback = result
      ? {
          hit: '方向正确，反应时 ' + r.press!.ms + ' ms',
          early: '按得太早，请等箭头出现',
          miss: '未在时限内作答',
          wrong: '方向相反',
        }[result]
      : '';
    const check = run.rows.map((x) => x.speech!.target + '（答 ' + x.answer + '）').join('、');
    leave(
      '练习结束 · ' +
        check +
        (result
          ? '。' + feedback
          : run.plan.task === 'recall'
            ? '。末位应为 ' + run.rows.map((x) => x.speech!.target[2]).join('') + '，回忆为 ' + answer.recall
            : '。费力评分 ' + answer.rating + ' / 10') +
        '。练习不计分。',
    );
  }
  btn('pause').onclick = pause;
  btn('play').onclick = () => void play();
  btn('undo').onclick = () => select('');
  buttons('key').forEach((b) => (b.onclick = () => select(b.dataset.key!)));
  buttons('rate').forEach(
    (b) =>
      (b.onclick = () => {
        answer.rating = Number(b.dataset.rate);
        drawAnswer();
      }),
  );
  btn('submit').onclick = () => {
    if ((phase === 'answer' || phase === 'recall') && !btn('submit').disabled) commit();
  };
  window.addEventListener('keydown', (e) => {
    if (phase === 'idle' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (phase === 'playing' && current.cue && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      respond(e.key === 'ArrowLeft' ? 'left' : 'right');
    } else if (phase === 'answer' || phase === 'recall') {
      if (/^[0-9?]$/.test(e.key)) select(e.key);
      else if (e.key === 'Backspace') {
        e.preventDefault();
        select('');
      }
    }
  });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden && phase === 'playing') pause();
    },
    { capture: true },
  );
  window.addEventListener('pagehide', pause, { capture: true });
  return { start, stop };
}
