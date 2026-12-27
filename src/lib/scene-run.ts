import { conditions, type Scene, type SceneId } from '../data/scene.ts';
import { random } from './studio/core.ts';

export type Answer = 0 | 1;
export interface Change {
  at: number;
  answer: Answer;
}
export interface Trial {
  values: number[];
  seed: number;
  target: boolean;
}
export interface Observation extends Trial {
  answer: Answer;
  seconds: number;
  rt: number;
  changes: Change[];
}
export interface Run {
  id: SceneId;
  seed: number;
  simulated: boolean;
  trials: Trial[];
  rows: Observation[];
}
export function design(s: Scene, values: number[], repeats: number, seed: number, simulated = false): Run {
  const rng = random(seed);
  const trials: Trial[] = [];
  const levels = conditions(s, values);
  if (!Number.isInteger(repeats) || repeats < 1 || (s.id === 'attention' && repeats % 2))
    throw Error('检查重复次数');
  for (const level of levels) {
    for (let i = 0; i < repeats; i++) {
      trials.push({
        values: [level, ...values.slice(1)],
        seed: Math.floor(rng() * 2 ** 30),
        target: s.id === 'attention' && i % 2 === 1,
      });
    }
  }
  for (let i = trials.length - 1; i > 0; i--) {
    const j = Math.floor((i + 1) * rng());
    [trials[i], trials[j]] = [trials[j], trials[i]];
  }
  return { id: s.id, seed, simulated, trials, rows: [] };
}
export function mark(changes: Change[], at: number, answer: Answer) {
  const prev = changes.at(-1);
  if (!Number.isFinite(at) || at < 0 || (prev && (prev.at >= at || prev.answer === answer))) return;
  changes.push({ at, answer });
}
export function dwell(row: Observation) {
  let two = 0;
  const { changes, seconds } = row;
  for (let i = 0; i < changes.length; i++) {
    if (changes[i].answer) two += (changes[i + 1]?.at ?? seconds) - changes[i].at;
  }
  const observed = changes.length ? seconds - changes[0].at : 0;
  return { two, observed, switches: Math.max(0, changes.length - 1) };
}
export function summary(run: Run) {
  const values = [...new Set(run.trials.map((t) => t.values[0]))].sort((a, b) => a - b);
  return values.map((value) => {
    const rows = run.rows.filter((r) => r.values[0] === value);
    const n = rows.length;
    const count = (test: (r: Observation) => boolean) => rows.filter(test).length;
    const targets = count((r) => r.target);
    let yes = count((r) => r.answer === 1);
    let weight = n;
    let switches = 0;
    if (run.id === 'switching') {
      yes = weight = 0;
      for (const row of rows) {
        const d = dwell(row);
        yes += d.two;
        weight += d.observed;
        switches += d.switches;
      }
    } else if (run.id === 'attention') yes = count((r) => Boolean(r.answer) === r.target);
    return {
      value,
      n,
      yes,
      weight,
      switches,
      rate: weight ? yes / weight : null,
      targets,
      hits: count((r) => r.target && r.answer === 1),
      falseAlarms: count((r) => !r.target && r.answer === 1),
      meanMs: n ? Math.round((1000 * rows.reduce((sum, r) => sum + r.rt, 0)) / n) : null,
    };
  });
}
// Deliberately constructed teaching examples. These probabilities are not fitted to human data.
export function simulate(s: Scene, values: number[], repeats: number, seed: number) {
  const run = design(s, values, repeats, seed, true);
  const probabilities: Record<SceneId, number[]> = {
    streaming: [0.15, 0.47, 0.84],
    buildup: [0.25, 0.55, 0.74],
    switching: [],
    grouping: [0.18, 0.46, 0.81],
    coherence: [0.9, 0.51, 0.12],
    continuity: [0.08, 0.4, 0.82],
    attention: [0.58, 0.74, 0.92],
    cocktail: [0.27, 0.52, 0.79],
  };
  for (const t of run.trials) {
    const rand = random(t.seed);
    const [x, y, z] = t.values;
    const seconds =
      s.id === 'switching'
        ? z
        : s.id === 'streaming'
          ? (40 * y) / 1000
          : s.id === 'attention'
            ? (32 * z) / 1000
            : s.id === 'buildup'
              ? (4 * x * z) / 1000
              : s.id === 'grouping' || s.id === 'continuity'
                ? 3.6
                : 3;
    const changes: Change[] = [];
    const rt = 0.35 + rand() * 0.9;
    const chance = probabilities[s.id][s.levels.indexOf(x)];
    let answer: Answer = rand() < chance ? 1 : 0;
    if (s.id === 'switching') {
      answer = rand() < 0.6 ? 0 : 1;
      for (let at = rt; at < seconds; at += 1.3 - 3 * Math.log(1 - rand())) {
        if (changes.length) answer = answer === 1 ? 0 : 1;
        mark(changes, at, answer);
      }
    } else if (s.id === 'attention' && !t.target) answer = answer ? 0 : 1;
    run.rows.push({ ...t, seconds, answer, rt, changes });
  }
  return run;
}
export function csv(s: Scene, run: Run) {
  const cells: (string | number)[][] = [
    [
      'scene',
      'source',
      'seed',
      'trial',
      'planned',
      'stimulus_seed',
      ...s.knobs.map((k) => k[0] + ' (' + k[1] + ')'),
      'duration_s',
      'target_B',
      'choice',
      'report',
      'correct',
      'rt_reference',
      'rt_ms',
      'switches',
      'reported_s',
      'two_stream_s',
      'events_s_choice',
    ],
  ];
  run.rows.forEach((r, i) => {
    const attention = s.id === 'attention',
      continuous = s.id === 'switching';
    const d = dwell(r);
    cells.push([
      s.id,
      run.simulated ? 'simulation' : 'participant',
      run.seed,
      i + 1,
      run.trials.length,
      r.seed,
      ...r.values,
      r.seconds,
      attention ? +r.target : '',
      r.answer,
      s.answers[r.answer],
      attention ? +(!!r.answer === r.target) : '',
      continuous ? 'onset' : 'offset',
      Math.round(r.rt * 1000),
      continuous ? d.switches : '',
      continuous ? d.observed.toFixed(4) : '',
      continuous ? d.two.toFixed(4) : '',
      r.changes.map((c) => c.at.toFixed(4) + ':' + c.answer).join('|'),
    ]);
  });
  return (
    '\uFEFF' +
    cells.map((row) => row.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(',')).join('\r\n')
  );
}

export const analysisCode = `# Python 3 · 运行 python scene.py 记录.csv
import csv, sys
from collections import defaultdict
from statistics import mean

groups = defaultdict(list)
with open(sys.argv[1], encoding="utf-8-sig", newline="") as f:
    data = csv.DictReader(f)
    factor = data.fieldnames[6]
    for trial in data:
        groups[float(trial[factor])].append(trial)
for level, rows in sorted(groups.items()):
    first = rows[0]
    if first["scene"] == "switching":
        metric = "双流时间占比"
        rate = sum(float(r["two_stream_s"]) for r in rows) / sum(float(r["reported_s"]) for r in rows)
        print("切换次数", sum(int(r["switches"]) for r in rows))
    elif first["scene"] == "attention":
        metric = "正确率"
        rate = mean(int(r["correct"]) for r in rows)
    else:
        metric = "第二选项报告率"
        rate = mean(int(r["choice"]) for r in rows)
    print(first["source"], factor, level, "n =", len(rows), metric, format(rate, ".1%"))
    print("平均反应时 (ms)", round(mean(int(r["rt_ms"]) for r in rows)))
`;
