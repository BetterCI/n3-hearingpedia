import { profiles, rooms, tests, type Test, type Profile } from '../data/casebook';
import { levels } from '../lib/abr';
import { openCase, historyCSV, finding, type Sheet } from '../lib/casebook';
import { renderReport } from './casebook-plots';
import { el, btn, put, all, pressed, bind, initWorkbook } from './case-workbook';

export function initCasebook() {
  const airOnly = profiles.map(() => false);

  el('levels').innerHTML = levels
    .map((v) => `<button data-level="${v}" aria-label="${v} dB nHL">${v}</button>`)
    .join('');

  function draw(p: Profile, s: Sheet, index: number) {
    const t = s.active;
    all('room').forEach((a) => (a.hidden = a.dataset.room !== t));
    const speechLink = document.querySelector<HTMLAnchorElement>('[data-room="speech"]')!;
    speechLink.search = '?case=' + p.id + '&ear=' + s.ear;
    speechLink.textContent = '用本例练习言语测听 ↗';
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

  const { current, refresh } = initWorkbook<Test, Profile, Sheet>({
    profiles,
    tests,
    title: (t) => rooms[t].title,
    openCase: (p) => {
      airOnly[profiles.indexOf(p)] = false;
      return openCase(p);
    },
    draw,
    summary: (p, s, t) => finding(p, t, s.repeat),
    waiting: (p, s, t) => t === 'oae' && !!p.unstable && !s.repeat,
    description: (p) => '虚构成人 · ' + p.age + ' 岁',
    filename: 'hearingpedia-cases.csv',
    historyCSV,
  });
  bind('ear', (v) => {
    current().s.ear = v === '0' ? 0 : 1;
    refresh();
  });
  bind('level', (v) => {
    current().s.level = Number(v);
    refresh();
  });
  bind('path', (v) => {
    airOnly[current().index] = v === 'air';
    refresh();
  });
  btn('repeat').onclick = () => {
    const { s } = current();
    if (!s.repeat) {
      s.repeat = true;
      s.initial = false;
    } else s.initial = !s.initial;
    refresh();
  };
  new ResizeObserver(() => {
    const { p, s, index } = current();
    renderReport(p, s, airOnly[index]);
  }).observe(el('case-plot'));
}
