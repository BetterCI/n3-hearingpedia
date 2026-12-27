import { clamp, mean, random } from './studio/core.ts';
import type { Masker, Trial } from './speech-in-noise.ts';

export const lessons = {
  listen: ['对比试听', '两组数字都听清了，哪一组更费力？'],
  rating: ['费力评分', '答对一样多时，费力感也一样吗？'],
  dual: ['双任务', '一边听数字，一边判断方向，会慢多少？'],
  recall: ['末位回忆', '刚才听对的数字，过一会儿还记得吗？'],
  pupil: ['瞳孔模拟', '初始瞳孔大小不同，如何比较后续变化？'],
};
export type Lesson = keyof typeof lessons;
export type Task = Exclude<Lesson, 'listen' | 'pupil'>;
export type Plan = { task: Task; A: number; B: number; noise: Masker; repeats: number; seed: number };
export type Condition = 'A' | 'B';
export type Side = 'left' | 'right';
export type Role = 'visual' | 'speech' | 'both';
export const roles = { visual: '只看箭头', speech: '只听数字', both: '听数字 + 看箭头' };
export const listSize = 3,
  deadline = 1200,
  earliest = 100;
export type Step = {
  round: number;
  condition: Condition | null;
  speech: Trial | null;
  cue: { side: Side; delay: number } | null;
};
export function kind(t: Step): Role {
  return !t.speech ? 'visual' : t.cue ? 'both' : 'speech';
}
export type Press = { side: Side; ms: number | null };
export type Response = { answer: string; rating: number | null; press: Press | null; recall: string };
export type Row = Step & Response;
export type Run = { plan: Plan; steps: Step[]; rows: Row[]; source: 'real' | 'demo' };
export function empty(): Response {
  return { answer: '', rating: null, press: null, recall: '' };
}
export const conditions: Condition[] = ['A', 'B'];

function shuffle<T>(array: T[], rand: () => number) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}
function triplet(rand: () => number, noise: Masker, snr: number): Trial {
  const target = Array.from({ length: 3 }, () => Math.floor(rand() * 10)).join('');
  return { target, noise, phase: 'same', snr, noiseSeed: Math.floor(rand() * 4294967296) };
}
export function preview(noise: Masker, index: number) {
  const rand = random(Math.imul(index + 1, 1597334677));
  return triplet(rand, noise, 0);
}
export function createRun(plan: Plan, source: Run['source'] = 'real'): Run {
  const { seed, noise, repeats, task } = plan;
  const rand = random(Math.imul(seed, 1597334677));
  const steps: Step[] = [];
  // Visual baseline and both dual conditions use the same distribution of
  // onsets and sides, shuffled independently to avoid a predictive sequence.
  const first = rand() < 0.5 ? 0 : 1;
  const cues = Array.from({ length: repeats }, (_, i) => ({
    side: ((i + first) % 2 ? 'left' : 'right') as Side,
    delay: 850 + Math.floor(rand() * 1151),
  }));
  const streams = Array.from({ length: 3 }, () => shuffle(cues.slice(), rand));
  for (let i = 0; i < repeats; i++) {
    const round = i + 1;
    const blocks: Step[][] = [];
    if (task === 'dual') blocks.push([{ round, condition: null, speech: null, cue: streams[0][i] }]);
    conditions.forEach((condition, k) => {
      const speech = () => triplet(rand, noise, plan[condition]);
      blocks.push(
        Array.from({ length: task === 'recall' ? listSize : 1 }, () => ({
          round,
          condition,
          speech: speech(),
          cue: null,
        })),
      );
      if (task === 'dual') blocks.push([{ round, condition, speech: speech(), cue: streams[k + 1][i] }]);
    });
    steps.push(...shuffle(blocks, rand).flat());
  }
  return { plan: { ...plan }, source, steps, rows: [] };
}
export function visualResult(row: Row) {
  if (!row.cue) return null;
  const p = row.press;
  if (!p || (p.ms !== null && p.ms > deadline)) return 'miss';
  if (p.ms === null || p.ms < earliest) return 'early';
  return row.cue.side === p.side ? 'hit' : 'wrong';
}
export function hits(r: Row) {
  return [...(r.speech?.target ?? '')].filter((x, i) => x === r.answer[i]).length;
}
function median(values: number[]) {
  if (!values.length) return null;
  const ordered = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[mid] : (ordered[mid - 1] + ordered[mid]) / 2;
}
export function cost(single: number | null, dual: number | null) {
  return single !== null && single > 0 && dual !== null ? (100 * (dual - single)) / single : null;
}

export function stats(rows: Row[]) {
  const speech = rows.filter((r) => r.speech),
    visual = rows.filter((r) => r.cue);
  const rated = rows.flatMap((r) => (r.rating === null ? [] : [r.rating]));
  const remembered = speech.filter((r) => r.recall !== '');
  const eligible = remembered.filter((r) => r.speech!.target[2] === r.answer[2]);
  const correct = visual.filter((r) => visualResult(r) === 'hit');
  const recalled = (list: Row[]) => list.filter((r) => r.recall === r.speech!.target[2]).length;
  return {
    n: rows.length,
    words: speech.reduce((n, r) => n + hits(r), 0),
    total: speech.length * 3,
    groups: speech.filter((r) => hits(r) === 3).length,
    rating: rated.length ? mean(rated) : null,
    visual: visual.length,
    correct: correct.length,
    early: visual.filter((r) => visualResult(r) === 'early').length,
    missed: visual.filter((r) => visualResult(r) === 'miss').length,
    wrong: visual.filter((r) => visualResult(r) === 'wrong').length,
    rt: median(correct.map((r) => r.press!.ms!)),
    recalled: recalled(remembered),
    remembered: remembered.length,
    kept: recalled(eligible),
    eligible: eligible.length,
  };
}
export function groups(run: Run) {
  const group = (condition: Condition | null, role: Role) => {
    const rows = run.rows.filter((r) => r.condition === condition && kind(r) === role);
    return { condition, role, rows, ...stats(rows) };
  };
  const dual = run.plan.task === 'dual';
  return [
    ...(dual ? [group(null, 'visual')] : []),
    ...conditions.flatMap((c) => [group(c, 'speech'), ...(dual ? [group(c, 'both')] : [])]),
  ];
}

export function simulate(plan: Plan) {
  const run = createRun(plan, 'demo'),
    rand = random(plan.seed ^ 0x7425deba);
  function guess(value: string, prob: number) {
    return rand() < prob ? value : String(Math.floor(rand() * 10));
  }
  for (const s of run.steps) {
    const result = empty();
    const load = s.speech ? 1 / (1 + Math.exp((s.speech.snr + 8) / 3)) : 0;
    if (s.speech) result.answer = [...s.speech.target].map((d) => guess(d, 1 - load * (s.cue ? 1 : 0.9))).join('');
    if (plan.task === 'rating') result.rating = clamp(Math.round(1 + 8 * load + 3 * (rand() - 0.5)), 0, 10);
    if (plan.task === 'recall') result.recall = guess(result.answer[2], 0.9 - 0.5 * load);
    if (s.cue && rand() > 0.03 + 0.1 * load) {
      const correct = rand() > 0.03 + 0.15 * load;
      result.press = {
        side: correct ? s.cue.side : s.cue.side === 'left' ? 'right' : 'left',
        ms: Math.round(310 + 150 * rand() + (s.speech ? 35 + 180 * load : 0)),
      };
    }
    run.rows.push({ ...s, ...result });
  }
  return run;
}

export function csv(run: Run) {
  const p = run.plan;
  return [
    'source,task,seed,repeats,snr_a_db,snr_b_db,masker,trial,round,condition,role,snr_db,noise_seed,t1,t2,t3,a1,a2,a3,word_hits,rating_0_10,arrow,planned_onset_ms,button,rt_ms,visual_result,recall,recall_correct,initial_final_correct',
    ...run.rows.map((r, i) => {
      const t = r.speech;
      const digits = (s?: string) => [0, 1, 2].map((j) => s?.[j] ?? '');
      return [
        run.source,
        p.task,
        p.seed,
        p.repeats,
        p.A,
        p.B,
        p.noise,
        i + 1,
        r.round,
        r.condition,
        kind(r),
        t?.snr,
        t?.noiseSeed,
        ...digits(t?.target),
        ...digits(r.answer),
        t ? hits(r) : '',
        r.rating,
        r.cue?.side,
        r.cue?.delay,
        r.press?.side,
        r.press?.ms,
        visualResult(r),
        r.recall,
        r.recall ? Number(r.recall === t?.target[2]) : '',
        r.recall ? Number(r.answer[2] === t?.target[2]) : '',
      ].join(',');
    }),
  ].join('\r\n');
}
