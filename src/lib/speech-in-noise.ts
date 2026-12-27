import { clamp, mean, random } from './studio/core.ts';

export const sets = { digits: '0123456789', zodiac: '鼠牛虎兔龙蛇马羊猴鸡狗猪' };
export const noises = { steady: '稳态噪声', modulated: '调幅噪声', babble: '多人语声' };
export const phases = { same: '同相 N₀S₀', inverted: '反相 N₀Sπ' };
export const protocols = {
  fixed: [
    '固定信噪比',
    '你觉得听清了几个？实际答对了几个？',
    '保持背景声与信噪比不变。每次听完依次选三个词，可以重复选择。试着在提交前估计自己听清了几项。',
  ],
  maskers: [
    '噪声对照',
    '信噪比相同，哪种背景声最难听清？',
    '每轮随机排列稳态噪声、4 Hz 调幅噪声和两位朗读者的叠加语声。比较三种背景下整组答对的比例。',
  ],
  curve: [
    '识别曲线',
    '信噪比提高多少，整组正确率能过半？',
    '以所选信噪比为中心，每轮随机呈现五档，相邻相差 4 dB。对比实测比例和拟合曲线。',
  ],
  srt: [
    '自适应 SRT',
    '怎样用一串回答找到 50% 识别点？',
    '三项全对，下一次降低信噪比。只要一项错就提高信噪比。观察阶梯何时开始反复转向。',
  ],
  bild: [
    '双耳 BILD',
    '只反转右耳语音，识别阈值会变吗？',
    '同相与反相各用一条独立阶梯，按随机顺序交错呈现。噪声始终双耳相同。比较两条阶梯的阈值。',
  ],
};
export type Mode = keyof typeof protocols;
export type Masker = keyof typeof noises;
export type Phase = keyof typeof phases;
export type Config = {
  mode: Mode;
  set: keyof typeof sets;
  noise: Masker;
  phase: Phase;
  snr: number;
  repeats: number;
  seed: number;
};
export type Trial = {
  target: string;
  noise: Masker;
  phase: Phase;
  snr: number;
  noiseSeed: number;
};
export type Row = Trial & {
  answer: string;
  hits: number;
  perceived: number | null;
  reversal: boolean;
  next: number;
};
export type Run = { config: Config; rows: Row[]; source: 'real' | 'demo' };
export const adaptive = (mode: Mode) => mode === 'srt' || mode === 'bild';
export const maskerKeys = Object.keys(noises) as Masker[];
export const phaseKeys = Object.keys(phases) as Phase[];
export const offsets = [-8, -4, 0, 4, 8];
export const limit = (c: Config) =>
  adaptive(c.mode)
    ? c.mode === 'bild'
      ? 48
      : 24
    : c.repeats * (c.mode === 'curve' ? offsets.length : c.mode === 'maskers' ? maskerKeys.length : 1);

function permutation<T>(values: T[], seed: number) {
  const bank = values.slice();
  const rand = random(seed);
  for (let i = bank.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [bank[i], bank[j]] = [bank[j], bank[i]];
  }
  return bank;
}

// The unit of the staircase is one complete, correctly ordered triplet.
export function track(rows: Row[], phase: Phase) {
  const series = rows.filter((r) => r.phase === phase);
  const turns = series.filter((r) => r.reversal).map((r) => r.snr);
  const done = turns.length >= 6 || series.length >= 24;
  return { series, turns, done, threshold: turns.length >= 6 ? mean(turns.slice(-4)) : null };
}

export function nextTrial(run: Run): Trial | null {
  const { rows, config: c } = run;
  const n = rows.length;
  if (n >= limit(c)) return null;
  // Index a single seeded stream, so adjacent groups are not the first draws
  // of linearly related LCG seeds. Four draws per group, independent of answers.
  const rand = random(c.seed);
  for (let skip = 0; skip < 4 * (n + 1); skip++) rand();
  const pool = sets[c.set];
  const target = Array.from({ length: 3 }, () => pool[Math.floor(rand() * pool.length)]).join('');
  const noiseSeed = Math.floor(rand() * 4294967296);
  let { phase, snr, noise } = c;
  function block<T>(choices: T[]) {
    const round = Math.floor(n / choices.length);
    return permutation(choices, c.seed ^ Math.imul(round + 1, 1597334677))[n % choices.length];
  }
  if (c.mode === 'maskers') noise = block(maskerKeys);
  if (c.mode === 'curve') snr += block(offsets);
  if (adaptive(c.mode)) {
    if (c.mode === 'bild') {
      phase = block(phaseKeys);
      if (track(rows, phase).done) phase = phase === 'same' ? 'inverted' : 'same';
    }
    const t = track(rows, phase);
    if (t.done) return null;
    snr = t.series.at(-1)?.next ?? snr;
  }
  return { target, noise, phase, snr, noiseSeed };
}

export function respond(run: Run, answer: string, perceived: number | null = null) {
  const trial = nextTrial(run);
  if (!trial || answer.length !== 3 || [...answer].some((v) => !sets[run.config.set].includes(v)))
    throw new Error('请按顺序选满三个词。');
  const hits = [...answer].filter((w, i) => w === trial.target[i]).length;
  let reversal = false,
    next = trial.snr;
  if (adaptive(run.config.mode)) {
    const t = track(run.rows, trial.phase);
    const last = t.series.findLast((r) => r.next !== r.snr);
    const direction = hits === 3 ? -1 : 1;
    reversal = !!last && Math.sign(last.next - last.snr) !== direction;
    const step = t.turns.length + Number(reversal) >= 2 ? 2 : 4;
    next = clamp(trial.snr + direction * step, -24, 16);
  }
  const row = { ...trial, hits, answer, perceived, next, reversal };
  run.rows.push(row);
  return row;
}

export function simulate(c: Config): Run {
  const run: Run = { source: 'demo', config: { ...c }, rows: [] };
  const rand = random(c.seed ^ 0x735bcda1);
  const pool = sets[c.set];
  let t;
  while ((t = nextTrial(run))) {
    // Independent item model with fictitious effects, no microphone or listeners.
    const center = { steady: -10, modulated: -13, babble: -8 }[t.noise] - (t.phase === 'inverted' ? 4 : 0);
    const p = 1 / (1 + Math.exp((center - t.snr) / 3));
    respond(run, [...t.target].map((w) => (rand() < p ? w : pool[Math.floor(rand() * pool.length)])).join(''));
  }
  return run;
}

export function confusion(run: Run) {
  const pool = sets[run.config.set];
  const counts = Array.from(pool, () => Array.from(pool, () => 0));
  for (const row of run.rows) {
    [...row.target].forEach((v, i) => counts[pool.indexOf(v)][pool.indexOf(row.answer[i])]++);
  }
  return counts;
}

export function summarize(rows: Row[]) {
  const rated = rows.filter((r) => r.perceived !== null);
  return {
    groups: rows.filter((r) => r.hits === 3).length,
    hits: rows.reduce((s, r) => s + r.hits, 0),
    rated: rated.length,
    estimate: rated.length ? mean(rated.map((r) => r.perceived!)) : null,
    actual: rated.length ? mean(rated.map((r) => r.hits)) : null,
  };
}

export function curvePoints(run: Run) {
  return offsets
    .map((delta) => {
      const snr = run.config.snr + delta;
      const rows = run.rows.filter((r) => r.snr === snr);
      return { snr, n: rows.length, hits: summarize(rows).groups };
    })
    .filter((p) => p.n);
}

export function probability(snr: number, midpoint: number, width: number) {
  return 1 / (1 + Math.exp((midpoint - snr) / width));
}

// Descriptive binomial likelihood on a bounded grid, never extrapolate to unseen SNRs.
export function fit(run: Run) {
  const pts = curvePoints(run);
  if (run.config.mode !== 'curve' || pts.length !== 5 || pts.some((p) => p.n < 2)) return null;
  if (!pts.some((a, i) => 2 * a.hits < a.n && pts.slice(i + 1).some((b) => 2 * b.hits > b.n))) return null;
  let best = { score: -Infinity, midpoint: 0, width: 0 };
  for (let i = 0; i <= 160; i++) {
    const midpoint = pts[0].snr + i / 10;
    for (let j = 5; j <= 100; j++) {
      const width = j / 10;
      let score = 0;
      for (const p of pts) {
        const q = probability(p.snr, midpoint, width);
        score += p.hits * Math.log(q) + (p.n - p.hits) * Math.log1p(-q);
      }
      if (score > best.score) best = { score, midpoint, width };
    }
  }
  return best.width >= 10 || best.midpoint <= pts[0].snr || best.midpoint >= pts[4].snr ? null : best;
}

export function csv(run: Run) {
  const c = run.config;
  return [
    'source,protocol,material,seed,start_db,planned_max,trial,noise,phase,snr_db,masker_seed,target_1,target_2,target_3,answer_1,answer_2,answer_3,hits,all_correct,perceived,reversal,proposed_next_db',
    ...run.rows.map((r, i) =>
      [
        run.source,
        c.mode,
        c.set,
        c.seed,
        c.snr,
        limit(c),
        i + 1,
        r.noise,
        r.phase === 'same' ? 'N0S0' : 'N0Spi',
        r.snr,
        r.noiseSeed,
        ...r.target,
        ...r.answer,
        r.hits,
        Number(r.hits === 3),
        r.perceived ?? '',
        adaptive(c.mode) ? Number(r.reversal) : '',
        adaptive(c.mode) ? r.next : '',
      ].join(','),
    ),
  ].join('\r\n');
}
