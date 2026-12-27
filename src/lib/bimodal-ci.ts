import { random } from './studio/core.ts';
import type { Masker } from './speech-in-noise.ts';
export const lessons = {
  compare: [
    '装置对照',
    '同一组数字，换一条听觉通路会怎样？',
    '播放中切换装置，声音会从当前位置继续。先只听左耳，再加入右耳的低频或声码器信号。',
  ],
  acoustic: [
    '低频补充',
    '右耳多听到一些低频，数字更容易分辨吗？',
    '先只听右耳，把低通上限从 300 Hz 调到 1,500 Hz，再切回双模。比较哪些语音细节发生了变化。',
  ],
  mapping: [
    '频带匹配',
    '两耳用相同的频带传递语音包络吗？',
    '改变右侧合成带的位置，再按“恢复对齐”。点选图中的频带，核对左右两侧的中心频率。',
  ],
  timing: [
    '延迟与平衡',
    '一侧晚到或更响，声像会向哪里偏？',
    '先把相对电平设为零，只改变处理延迟。再让两路同步，只改变电平。注意声音是否仍像一个整体。',
  ],
  shadow: [
    '头影效应',
    '干扰移到右边，哪一耳的输入信噪比更高？',
    '拖动橙色噪声源，语音始终在正前方。比较两耳的输入值，再切换听音通路。',
  ],
  test: [
    '数字听辨',
    '隐藏装置条件后，每种组合能听对多少？',
    '按顺序输入每组三个数字。所有条件随机交错，答完再查看各组答案和成绩。',
  ],
};
export type Lesson = keyof typeof lessons;
export const paths = {
  ci: ['单侧 CI', 'CI', '静音'],
  ciRight: ['右侧 CI', '静音', 'CI'],
  ha: ['单侧助听器', '静音', '低频'],
  bimodal: ['双模', 'CI', '低频'],
  bilateral: ['双侧 CI', 'CI', 'CI'],
  original: ['原始输入', '原声', '原声'],
} as const;
export type Path = keyof typeof paths;
export type Device = Exclude<Path, 'original' | 'ciRight'>;
export const devices: Device[] = ['ci', 'ha', 'bimodal', 'bilateral'];
export type Settings = {
  bands: number;
  cutoff: number;
  shift: number;
  delay: number;
  balance: number;
  noise: Masker | 'quiet';
  snr: number;
  angle: number;
};
export function defaults(id: Lesson): Settings {
  return {
    bands: 8,
    cutoff: 700,
    shift: id === 'mapping' ? 4 : 0,
    delay: id === 'timing' ? 6 : 0,
    balance: 0,
    noise: id === 'shadow' || id === 'test' ? 'steady' : 'quiet',
    snr: -4,
    angle: id === 'shadow' ? 60 : 0,
  };
}
export const signed = (n: number) => (n > 0 ? '+' : '') + n;
export function shadow(angle: number) {
  const d = 12 * Math.sin((angle * Math.PI) / 180);
  return [Math.max(0, d), Math.max(0, -d)];
}
export function earSnrs(s: Settings) {
  return shadow(s.angle).map((a) => (s.noise === 'quiet' ? null : s.snr + a));
}
export const edges = [200, 5000];
export function channels(p: Settings) {
  const ratio = edges[1] / edges[0],
    factor = 2 ** (p.shift / 12);
  return Array.from({ length: p.bands }, (_, i) => {
    const l = edges[0] * ratio ** (i / p.bands),
      h = edges[0] * ratio ** ((i + 1) / p.bands),
      center = Math.sqrt(l * h);
    return { lo: l, hi: h, left: center, right: center * factor, loR: l * factor, hiR: h * factor };
  });
}
export type Token = { target: string; seed: number };
export function preview(index: number): Token {
  const rand = random(Math.imul(index + 2026, 1597334677));
  return { target: String(Math.floor(rand() * 1000)).padStart(3, '0'), seed: Math.floor(rand() * 4294967296) };
}
export const sets = { all: '四种装置条件', bimodal: '单侧 CI 与双模', bilateral: '单侧 CI 与双侧 CI' };
export type Plan = { settings: Settings; set: keyof typeof sets; rounds: number; seed: number };
export type Trial = Token & { path: Device; round: number };
export type Run = { plan: Plan; source: 'real' | 'demo'; trials: Trial[]; answers: string[] };
export function choices(set: Plan['set']): Device[] {
  return set === 'all' ? devices : ['ci', set];
}
export function createRun(plan: Plan): Run {
  const rand = random(Math.imul(plan.seed, 1597334677)),
    trials: Trial[] = [];
  const used = new Set<string>();
  for (let round = 1; round <= plan.rounds; round++) {
    const paths = choices(plan.set).slice();
    while (paths.length) {
      const path = paths.splice(Math.floor(rand() * paths.length), 1)[0];
      let target: string;
      do {
        target = String(Math.floor(rand() * 1000)).padStart(3, '0');
      } while (used.has(target));
      used.add(target);
      trials.push({ round, path, target, seed: Math.floor(rand() * 4294967296) });
    }
  }
  return { plan: { ...plan, settings: { ...plan.settings } }, source: 'real', trials, answers: [] };
}
export function submit(r: Run, answer: string) {
  if (!/^[0-9?]{3}$/.test(answer) || r.answers.length >= r.trials.length) return false;
  r.answers.push(answer);
  return true;
}
// The null model deliberately gives all routes the same probability of success.
export function simulate(plan: Plan) {
  const r = createRun(plan),
    rand = random(plan.seed ^ 0x59e17d3);
  r.source = 'demo';
  for (const t of r.trials)
    submit(
      r,
      [...t.target]
        .map((d) => (rand() < 0.75 ? d : String((Number(d) + 1 + Math.floor(rand() * 9)) % 10)))
        .join(''),
    );
  return r;
}
export function rows(r: Run) {
  return r.answers.map((answer, i) => {
    const t = r.trials[i],
      hits = [...t.target].filter((d, j) => d === answer[j]).length;
    return { ...t, answer, hits, correct: Number(hits === 3) };
  });
}
export function summary(run: Run) {
  const data = rows(run);
  const groups = choices(run.plan.set).map((path) => {
    const list = data.filter((r) => r.path === path),
      n = list.length;
    const words = list.reduce((a, t) => a + t.hits, 0),
      full = list.reduce((a, t) => a + t.correct, 0);
    return {
      path,
      n,
      words,
      full,
      rate: n ? (100 * words) / (3 * n) : null,
      groupRate: n ? (100 * full) / n : null,
    };
  });
  const ref = groups[0].rate;
  return groups.map((g) => ({
    ...g,
    difference: ref === null || g.rate === null || g.path === 'ci' ? null : g.rate - ref,
  }));
}
export function csv(r: Run) {
  const p = r.plan,
    s = p.settings,
    ratios = earSnrs(s);
  return [
    'source,set,seed,rounds,trial,round,path,ci_bands,ha_lowpass_hz,right_shift_st,right_minus_left_ms,right_minus_left_db,masker,front_snr_db,masker_deg,snr_left_db,snr_right_db,noise_seed,t1,t2,t3,a1,a2,a3,hits,triplet_correct',
    ...rows(r).map((t, i) =>
      [
        r.source,
        p.set,
        p.seed,
        p.rounds,
        i + 1,
        t.round,
        t.path,
        s.bands,
        s.cutoff,
        s.shift,
        s.delay,
        s.balance,
        s.noise,
        s.noise === 'quiet' ? '' : s.snr,
        s.noise === 'quiet' ? '' : s.angle,
        ...ratios.map((n) => n?.toFixed(3)),
        t.seed,
        ...t.target,
        ...t.answer,
        t.hits,
        t.correct,
      ].join(','),
    ),
  ].join('\r\n');
}
