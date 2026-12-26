export type Question = { options: [string, string, string]; answer: number; reason: string };
export interface CaseTask<T extends string> {
  id: string;
  title: string;
  history: string;
  task: string;
  start: T;
  keys: [T, T];
  rationale: string;
  repeatPrompt?: string;
  interpret: Question;
  plan: Question;
}
export type Sheet<Test extends string> = {
  active: Test;
  seen: Test[];
  selected: Test[];
  repeat: boolean;
  interpret: number | null;
  plan: number | null;
  result?: Attempt<Test>;
};
export type Attempt<Test extends string> = {
  id: string;
  title: string;
  seen: Test[];
  selected: Test[];
  repeat: boolean;
  interpretation: string;
  plan: string;
  findingScore: number;
  interpretOK: boolean;
  planOK: boolean;
  score: number;
};
export function openCase<Test extends string>(p: CaseTask<Test>): Sheet<Test> {
  return {
    active: p.start,
    seen: [p.start],
    selected: [],
    repeat: false,
    interpret: null,
    plan: null,
  };
}
export function viewTest<Test extends string>(s: Sheet<Test>, t: Test) {
  s.active = t;
  if (!s.seen.includes(t)) s.seen.push(t);
}
export function selectEvidence<Test extends string>(s: Sheet<Test>, t: Test) {
  if (s.result || !s.seen.includes(t)) return;
  const i = s.selected.indexOf(t);
  if (i >= 0) s.selected.splice(i, 1);
  else if (s.selected.length < 2) s.selected.push(t);
}
export function pending<Test extends string>(p: CaseTask<Test>, s: Sheet<Test>) {
  if (s.result) return '本次判读已提交';
  if (p.repeatPrompt && !s.repeat) return p.repeatPrompt;
  if (s.selected.length !== 2) return '请从已查看的报告中选取两项依据';
  if (s.interpret === null || !p.interpret.options[s.interpret]) return '请选择综合判断';
  if (s.plan === null || !p.plan.options[s.plan]) return '请选择下一步计划';
  return '';
}
export function submit<Test extends string>(p: CaseTask<Test>, s: Sheet<Test>): Attempt<Test> | undefined {
  if (pending(p, s) || new Set(s.selected).size !== 2 || s.selected.some((t) => !s.seen.includes(t))) return;
  const findingScore = p.keys.filter((t) => s.selected.includes(t)).length;
  const interpretOK = p.interpret.answer === s.interpret,
    planOK = p.plan.answer === s.plan;
  const row: Attempt<Test> = {
    id: p.id,
    title: p.title,
    seen: [...s.seen],
    selected: [...s.selected],
    repeat: s.repeat,
    interpretation: p.interpret.options[s.interpret!],
    plan: p.plan.options[s.plan!],
    findingScore,
    interpretOK,
    planOK,
    score: findingScore + Number(interpretOK) + Number(planOK),
  };
  s.result = row;
  return row;
}
export function progress<Test extends string>(log: Attempt<Test>[]) {
  const first = log.filter((r, i) => log.findIndex((v) => v.id === r.id) === i);
  return { completed: first.length, firstScore: first.reduce((total, r) => total + r.score, 0) };
}
export function historyCSV<Test extends string>(
  log: Attempt<Test>[],
  name: (t: Test) => string,
  repeatTitle: string,
) {
  const titles = (list: Test[]) => list.map(name).join(' → ');
  const quote = (v: string | number) => '"' + String(v).replaceAll('"', '""') + '"';
  return [
    [
      '序号',
      '病例编号',
      '病例',
      '查阅顺序（含随附报告）',
      repeatTitle,
      '所选依据',
      '综合判断',
      '下一步',
      '依据得分',
      '判断得分',
      '计划得分',
      '总分',
      '满分',
    ],
    ...log.map((r, i) => [
      i + 1,
      r.id,
      r.title,
      titles(r.seen),
      r.repeat ? '是' : '否',
      titles(r.selected),
      r.interpretation,
      r.plan,
      r.findingScore,
      Number(r.interpretOK),
      Number(r.planOK),
      r.score,
      4,
    ]),
  ]
    .map((row) => row.map(quote).join(','))
    .join('\r\n');
}
