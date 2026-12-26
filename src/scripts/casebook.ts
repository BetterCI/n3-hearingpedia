import { profiles, rooms, tests, type Test } from '../data/casebook';
import { levels } from '../lib/abr';
import {
  openCase,
  viewTest,
  selectEvidence,
  pending,
  submit,
  progress,
  historyCSV,
  finding,
  type Attempt,
} from '../lib/casebook';
import { renderReport } from './casebook-plots';

const el = (id: string) => document.getElementById(id)!;
const btn = (id: string) => el(id) as HTMLButtonElement;
const put = (id: string, value: string) => (el(id).textContent = value);
const all = (attr: string) => document.querySelectorAll<HTMLButtonElement>('#casebook [data-' + attr + ']');
const pressed = (b: HTMLElement, v: boolean) => b.setAttribute('aria-pressed', String(v));
function bind(attr: string, fn: (v: string) => void) {
  all(attr).forEach((b) => (b.onclick = () => fn(b.getAttribute('data-' + attr)!)));
}
const titles = (list: Test[]) => list.map((t) => rooms[t].title).join('、');
export function initCasebook() {
  const sheets = profiles.map(openCase);
  const log: Attempt[] = [];
  let index = 0;
  let p = profiles[index],
    s = sheets[index];
  const airOnly = profiles.map(() => false);
  const summaries = profiles.map((row) =>
    Object.fromEntries(tests.map((t) => [t, finding(row, t, !!row.unstable)])),
  );
  el('levels').innerHTML = levels
    .map((v) => `<button data-level="${v}" aria-label="${v} dB nHL">${v}</button>`)
    .join('');
  function drawReport() {
    const t = s.active;
    put('view-count', `已查看 ${s.seen.length} / 4 项`);
    all('test').forEach((b) => {
      const test = b.dataset.test as Test;
      pressed(b, t === test);
      b.querySelector('small')!.textContent =
        test === p.start ? '随附报告' : s.seen.includes(test) ? '已查看' : '＋ 追加检查';
    });
    all('room').forEach((a) => (a.hidden = a.dataset.room !== t));
    all('ear').forEach((b) => pressed(b, Number(b.dataset.ear) === s.ear));
    all('level').forEach((b) => pressed(b, Number(b.dataset.level) === s.level));
    all('path').forEach((b) => pressed(b, (b.dataset.path === 'air') === airOnly[index]));
    el('retest').hidden = !(p.unstable && t === 'oae' && s.ear === 1);
    put(
      'retest-note',
      !s.repeat
        ? '左耳探头不稳，初测不可用于判读。'
        : s.initial
          ? '正在回看初测，判读采用复测记录。'
          : '复测已完成，判读采用复测记录。',
    );
    put('repeat', !s.repeat ? '固定探头并复测' : s.initial ? '查看复测' : '回看初测');
    renderReport(p, s, airOnly[index]);
  }
  function drawEvidence() {
    const selected = s.selected.length;
    all('evidence').forEach((b) => {
      const t = b.dataset.evidence as Test;
      const seen = s.seen.includes(t),
        chosen = s.selected.includes(t);
      pressed(b, chosen);
      const waiting = t === 'oae' && p.unstable && !s.repeat;
      b.disabled = !!s.result || !seen || !!waiting || (!chosen && selected >= 2);
      b.querySelector('small')!.textContent = seen
        ? waiting
          ? finding(p, 'oae', false)
          : summaries[index][t]
        : '尚未查看';
    });
    const msg = pending(p, s);
    btn('submit-case').disabled = !!msg;
    put('pending', msg || '已选两项依据，提交后查看参考解释。');
    put('status', s.result ? '已提交' : `已选 ${selected} / 2 项`);
  }
  function drawForm() {
    el('worksheet').hidden = !!s.result;
    el('review').hidden = !s.result;
    drawEvidence();
    if (s.result) {
      drawReview(s.result);
      return;
    }
    for (const key of ['interpret', 'plan'] as const) {
      el(key).innerHTML = p[key].options
        .map(
          (answer, i) =>
            `<label><input type="radio" name="${key}" value="${i}" ${s[key] === i ? 'checked' : ''}/><span>${answer}</span></label>`,
        )
        .join('');
      el(key)
        .querySelectorAll<HTMLInputElement>('input')
        .forEach((radio) => {
          radio.onchange = () => {
            s[key] = Number(radio.value);
            drawEvidence();
          };
        });
    }
  }
  function drawReview(r: Attempt) {
    put('score-card', `本次得分　${r.score} / 4`);
    const section = (
      title: string,
      points: number,
      total: number,
      chosen: string,
      ref: string,
      why: string,
    ) =>
      `<article><h3>${title}<span>${points} / ${total}</span></h3>
      <p>你的选择　${chosen}</p>${points === total ? '' : '<p class="answer">参考选择　' + ref + '</p>'}
      <p>${why}</p></article>`;
    el('reasons').innerHTML =
      section('报告依据', r.findingScore, 2, titles(r.selected), titles(p.keys), p.rationale) +
      section(
        '综合判断',
        Number(r.interpretOK),
        1,
        r.interpretation,
        p.interpret.options[p.interpret.answer],
        p.interpret.reason,
      ) +
      section('下一步', Number(r.planOK), 1, r.plan, p.plan.options[p.plan.answer], p.plan.reason);
    put('next-case', progress(log).completed === profiles.length ? '查看总成绩 ↓' : '下一病例 →');
  }
  function drawProgress() {
    const { completed, firstScore } = progress(log);
    const title = `完成 ${completed} / ${profiles.length} 例`;
    put('progress-label', title);
    (el('completion') as HTMLProgressElement).value = completed;
    btn('download').disabled = !log.length;
    put(
      'total-score',
      completed
        ? `首答得分 ${firstScore} / ${4 * completed}　·　共提交 ${log.length} 次`
        : '提交后可回看各病例得分',
    );
    all('case').forEach((a) => {
      const n = profiles.findIndex((row) => row.id === a.dataset.case);
      const done = log.some((r) => r.id === profiles[n].id);
      a.querySelector('i')!.textContent = done ? '✓' : '';
      a.setAttribute('aria-label', profiles[n].id + ' ' + profiles[n].title + (done ? ' 已完成' : ''));
      if (n === index) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    el('log').innerHTML = profiles
      .map((row) => {
        const attempts = log.filter((r) => r.id === row.id);
        const best = Math.max(...attempts.map((r) => r.score));
        return `<a href="#case-${row.id}"><span>${row.id}　${row.title}</span><b>${attempts.length ? '首答 ' + attempts[0].score + ' / 4' : '未提交'}</b>
       <small>${attempts.length > 1 ? '已练 ' + attempts.length + ' 次 · 最高 ' + best + ' 分' : attempts.length ? '查看病例 ↑' : '进入练习 ↑'}</small></a>`;
      })
      .join('');
  }
  function render() {
    p = profiles[index];
    s = sheets[index];
    put('case-title', p.id + '　' + p.title);
    put('age', '虚构成人 · ' + p.age + ' 岁');
    put('history', p.history);
    put('task', p.task);
    drawProgress();
    drawReport();
    drawForm();
  }
  function navigate() {
    if (location.hash === '#session') return;
    const n = profiles.findIndex((row) => location.hash === '#case-' + row.id);
    index = n < 0 ? 0 : n;
    render();
  }
  bind('test', (v) => {
    viewTest(s, v as Test);
    drawReport();
    drawEvidence();
  });
  bind('ear', (v) => {
    s.ear = v === '0' ? 0 : 1;
    drawReport();
  });
  bind('level', (v) => {
    s.level = Number(v);
    drawReport();
  });
  bind('path', (v) => {
    airOnly[index] = v === 'air';
    drawReport();
  });
  bind('evidence', (v) => {
    selectEvidence(s, v as Test);
    drawEvidence();
  });
  btn('repeat').onclick = () => {
    if (!s.repeat) {
      s.repeat = true;
      s.initial = false;
    } else s.initial = !s.initial;
    drawReport();
    drawEvidence();
  };
  btn('submit-case').onclick = () => {
    const result = submit(p, s);
    if (!result) return;
    log.push(result);
    drawForm();
    drawProgress();
    el('score-card').focus({ preventScroll: true });
    el('score-card').scrollIntoView({ block: 'nearest' });
  };
  btn('retry').onclick = () => {
    sheets[index] = openCase(p);
    airOnly[index] = false;
    render();
    el('case-' + p.id).scrollIntoView({ block: 'start' });
  };
  btn('next-case').onclick = () => {
    const remaining = profiles
      .map((_, n) => profiles[(index + n + 1) % profiles.length])
      .find((row) => !log.some((r) => r.id === row.id));
    location.hash = remaining ? 'case-' + remaining.id : 'session';
  };
  btn('download').onclick = () => {
    const a = document.createElement('a');
    a.download = 'hearingpedia-cases.csv';
    a.href = URL.createObjectURL(new Blob(['\ufeff', historyCSV(log)], { type: 'text/csv;charset=utf-8' }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  window.addEventListener('hashchange', navigate);
  if (location.hash === '#session') render();
  else navigate();
  new ResizeObserver(() => renderReport(p, s, airOnly[index])).observe(el('case-plot'));
}
