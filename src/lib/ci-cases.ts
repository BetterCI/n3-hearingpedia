import { reports, type Profile, type Test } from '../data/ci-cases.ts';
import { conditions, listLength } from '../data/ci-visits.ts';
import { openCase, historyCSV, type Sheet, type Attempt } from './case-session.ts';
import { baseline, assign, coverage, electrode } from './ci-map.ts';
import { ciQuery } from './ci-link.ts';
import { arrayReport, defaults, growth } from './ci-objective.ts';
import { spread, eabr } from './ci-objective-advanced.ts';
import { wilson } from './speech-room.ts';

export type CaseSheet = Sheet<Test> & {
  contact: number;
  condition: number;
  previous: boolean;
  masker: number;
  cursor: number;
  level: number;
  wave: boolean;
};
export const start = (p: Profile): CaseSheet => ({
  ...openCase(p),
  contact: p.site,
  condition: 2,
  previous: false,
  masker: p.site,
  cursor: 215,
  level: p.level,
  wave: false,
});
export const exportAttempts = (log: Attempt<Test>[]) =>
  historyCSV(log, (t) => reports[t], '本次操作完成阻抗复测');

export function program(p: Profile) {
  const b = baseline();
  const site = b.sites[p.site];
  if (p.disabled !== undefined) b.sites[p.disabled].on = false;
  b.redistribute = !!p.redistribute;
  site.t = p.t ?? site.t;
  site.c = p.c ?? site.c;
  return b;
}
export function records(p: Profile, repeat: boolean) {
  const setup = {
    ...defaults,
    site: p.site,
    scenario: p.scenario,
    repeat: p.scenario === 0 && (!p.repeatPrompt || repeat),
  };
  const impedance = arrayReport(setup);
  const ecap = growth(setup);
  const soe = spread(setup, p.level, p.sigma);
  const brain = eabr(setup, p.level, 1024, 0);
  const b = program(p),
    a = baseline();
  const bands = assign(b);
  const speech = conditions.map((label, i) => ({
    label,
    now: wilson(p.words[i], listLength),
    before: p.previous ? wilson(p.previous[i], listLength) : null,
  }));
  const flags = impedance.flatMap((r, i) => (r.blocked ? [electrode(i)] : []));
  const site = electrode(p.site);
  const target = b.sites[p.site];
  const off = b.sites.flatMap((r, i) => (!r.on ? [electrode(i)] : []));
  const info = coverage(b);
  const brief: Record<Test, string> = {
    impedance: (setup.repeat ? '复测' : '初测') + (flags.length ? '待核对 ' + flags.join('、') : '无提示'),
    ecap: !ecap
      ? '先复测阻抗'
      : ecap.first === null
        ? site + ' 量程内未检出'
        : site + ' 最低 ' + ecap.first + ' 级 · ' + ecap.used.length + ' 点',
    soe: !soe
      ? '缺少参考振幅'
      : soe.width === null
        ? '半高交点不全'
        : '半高全宽 ' + soe.width.toFixed(2) + ' 个间距',
    eabr: !brain
      ? '先复测阻抗'
      : brain.gap === null
        ? '未能同时检出两峰'
        : '峰间期 ' + brain.gap.toFixed(2) + ' ms',
    map: off.length
      ? off.join('、') + ' 停用 · ' + (b.redistribute ? '已重分配' : '保留空档')
      : site + ' · T ' + target.t + ' / C ' + target.c,
    speech: '安静 ' + p.words[0] + '/50 · +5 dB ' + p.words[2] + '/50',
  };
  return { setup, impedance, ecap, soe, brain, b, a, bands, info, speech, brief };
}
export type Records = ReturnType<typeof records>;
export function destination(p: Profile, s: CaseSheet, r: Records) {
  if (s.active === 'speech') {
    const q = new URLSearchParams({
      ci: p.id,
      condition: String(s.condition),
      visit: s.previous ? 'previous' : 'current',
    });
    return { room: 'virtual-speech-audiometry', hash: 'words', query: '?' + q, title: '用本组成绩练习计分' };
  }
  const map = s.active === 'map';
  const index = map || s.active === 'impedance' ? s.contact : p.site;
  const q = new URLSearchParams(ciQuery(index, r.b, p.id, r.setup.repeat));
  if (s.active === 'ecap') q.set('level', String(s.level));
  if (s.active === 'eabr') q.set('cursor', String(s.cursor));
  if (s.active === 'soe') q.set('masker', String(s.masker + 1));
  const hash = map
    ? r.b.redistribute
      ? 'bands'
      : 'map'
    : s.active === 'ecap' && !s.wave
      ? 'growth'
      : s.active;
  return {
    room: map ? 'virtual-ci-mapping' : 'virtual-ci-objective',
    hash,
    query: '?' + q,
    title: map ? '带入方案 B 调机' : '带入本例复查 ' + electrode(index),
  };
}
