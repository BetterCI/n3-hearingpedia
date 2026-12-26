import {
  viewTest,
  selectEvidence,
  submit,
  pending,
  progress,
  type Attempt,
  type Sheet,
  type CaseTask,
} from '../lib/case-session';
export const el = (id: string) => document.getElementById(id)!;
export const btn = (id: string) => el(id) as HTMLButtonElement;
export const put = (id: string, value: string) => (el(id).textContent = value);
export const all = (attr: string) =>
  document.querySelectorAll<HTMLButtonElement>('#casebook [data-' + attr + ']');
export const pressed = (b: HTMLElement, v: boolean) => b.setAttribute('aria-pressed', String(v));
export function bind(attr: string, fn: (v: string) => void) {
  all(attr).forEach((b) => (b.onclick = () => fn(b.getAttribute('data-' + attr)!)));
}

export function initWorkbook<Test extends string, P extends CaseTask<Test>, S extends Sheet<Test>>(config: {
  profiles: P[];
  tests: readonly Test[];
  title: (t: Test) => string;
  openCase: (p: P) => S;
  draw: (p: P, s: S, i: number) => void;
  summary: (p: P, s: S, t: Test) => string;
  waiting: (p: P, s: S, t: Test) => boolean;
  blocked?: (p: P, s: S, t: Test) => boolean;
  description: (p: P) => string;
  filename: string;
  historyCSV: (log: Attempt<Test>[]) => string;
}) {
  const { profiles, tests, openCase, historyCSV } = config;
  const titles = (list: Test[]) => list.map(config.title).join('、');
  const sheets = profiles.map(openCase);
  const log: Attempt<Test>[] = [];
  let index = 0;
  let p = profiles[index],
    s = sheets[index];

  function drawReport() {
    const t = s.active;
    put('view-count', `已查看 ${s.seen.length} / ${tests.length} 项`);
    all('test').forEach((b) => {
      const test = b.dataset.test as Test;
      pressed(b, t === test);
      b.querySelector('small')!.textContent =
        test === p.start
          ? '随附报告'
          : config.blocked?.(p, s, test)
            ? '待复测'
            : s.seen.includes(test)
              ? '已查看'
              : '＋ 追加检查';
    });

    config.draw(p, s, index);
  }
  function drawEvidence() {
    const selected = s.selected.length;
    all('evidence').forEach((b) => {
      const t = b.dataset.evidence as Test;
      const seen = s.seen.includes(t),
        chosen = s.selected.includes(t);
      pressed(b, chosen);
      const waiting = config.waiting(p, s, t);
      b.disabled = !!s.result || !seen || !!waiting || (!chosen && selected >= 2);
      b.querySelector('small')!.textContent = seen ? config.summary(p, s, t) : '尚未查看';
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
  function drawReview(r: Attempt<Test>) {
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
    put('age', config.description(p));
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
    if (config.blocked?.(p, s, v as Test)) s.active = v as Test;
    else viewTest(s, v as Test);
    drawReport();
    drawEvidence();
  });

  bind('evidence', (v) => {
    selectEvidence(s, v as Test);
    drawEvidence();
  });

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
    a.download = config.filename;
    a.href = URL.createObjectURL(new Blob(['\ufeff', historyCSV(log)], { type: 'text/csv;charset=utf-8' }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  window.addEventListener('hashchange', navigate);
  if (location.hash === '#session') render();
  else navigate();

  return {
    current: () => ({ p, s, index }),
    refresh: () => {
      drawReport();
      drawEvidence();
    },
  };
}
