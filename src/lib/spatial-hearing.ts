import { fs, gate, gaussian, level, random, range, signal, sine } from './studio/core.ts';
import { ears } from './listening-labs.ts';

export const lessons = {
  field: [
    '三维声场',
    '闭上眼睛，能分辨声源在身前还是身后吗？',
    '移动薄荷色声源，试着从右前方移到右后方。保持距离不变再调高声源，比较方向感和音色。',
  ],
  cues: [
    '双耳线索',
    '一只耳朵先听到，另一只耳朵更响，声音偏向哪边？',
    '保持同一个方位，依次只留时间差、只留声级差，再反转声级差。比较耳机里的左右偏移。',
  ],
  turn: [
    '转头取样',
    '转过头，前后两个方向还容易混淆吗？',
    '对比同侧的前后镜像位置。让虚拟头部左右转动，观察声源相对头部的角度如何变化。',
  ],
  bands: [
    '双耳整合',
    '低频给左耳，高频给右耳，还能听清三个数字吗？',
    '先分别试听两段频带，再同时给两耳。交换耳别，最后与双耳都听完整语音的条件比较。',
  ],
  release: [
    '空间去掩蔽',
    '同样的信噪比，把干扰移到一旁会怎样？',
    '目标数字始终在正前方。先比较同向与分开，再用新数字测试两种布局下的识别率。',
  ],
  locate: [
    '隐藏定位',
    '声源藏在哪里？',
    '听完一串短声，在方位盘上选择方向。可加入第二种条件，比较同一组方向下的定位误差。',
  ],
};
export type Lesson = keyof typeof lessons;
export const methods = {
  hrtf: 'HRTF 双耳',
  left: 'HRTF 仅左耳',
  right: 'HRTF 仅右耳',
  both: '时间差 + 声级差',
  itd: '仅时间差',
  ild: '仅声级差',
  conflict: '线索冲突',
  none: '双耳相同',
};
export type Method = keyof typeof methods;
export const routes = {
  low: '仅左耳低频',
  high: '仅右耳高频',
  split: '左低 · 右高',
  swap: '左高 · 右低',
  full: '双耳全频',
};
export type Route = keyof typeof routes;
export type Stim = 'noise' | 'low' | 'high';
export const directions = [0, 45, 90, 135, 180, -135, -90, -45];
export const names = ['正前', '右前', '正右', '右后', '正后', '左后', '正左', '左前'];
export const deg = Math.PI / 180;
export function wrap(angle: number) {
  const x = ((angle % 360) + 360) % 360;
  return x > 180 ? x - 360 : x;
}
export const angleText = (v: number) => (v > 0 && v < 180 ? '+' : '') + Math.round(v) + '°';
export const mirror = (v: number) => wrap(180 - v);
export const nearest = (v: number) => directions[(Math.round(wrap(v) / 45) + 8) % 8];
export function direction(az: number, el = 0, r = 1) {
  // Web Audio listener faces negative Z, right-handed axes.
  const d = r * Math.cos(el * deg);
  return [d * Math.sin(az * deg), r * Math.sin(el * deg), -d * Math.cos(az * deg)];
}
export function cues(az: number, method: Method) {
  const lateral = -Math.sin(az * deg);
  const itd = ['both', 'itd', 'conflict'].includes(method) ? Math.round(650 * lateral) : 0;
  const ild = ['both', 'ild', 'conflict'].includes(method)
    ? (Math.round(120 * lateral) * (method === 'conflict' ? -1 : 1)) / 10
    : 0;
  return { itd, ild, channels: ears(itd, ild) };
}
export function bursts(kind: Stim, seed = 336) {
  const rand = gaussian(seed);
  // Four short bursts. Include quiet flanks for panner settling and the convolution tail.
  return level(
    signal(fs * 1.6, (i) => {
      const t = i / fs - 0.13;
      if (t < 0 || t >= 1.32) return 0;
      const u = t % 0.33;
      if (u >= 0.2) return 0;
      const carrier = kind === 'noise' ? rand() : sine(kind === 'low' ? 500 : 4000, u);
      return carrier * gate(u, 0.2, 0.014);
    }),
    0.016,
  );
}

// Symmetric 97-tap low-pass, centred on each sample. Its residual is complementary.
export function divideSpeech(x: Float32Array, cutoff: number) {
  const half = 48,
    f = cutoff / fs;
  const taps = range(2 * half + 1, (i) => {
    const k = i - half;
    return (
      (k === 0 ? 2 * f : Math.sin(2 * Math.PI * f * k) / (Math.PI * k)) *
      (0.5 + 0.5 * Math.cos((Math.PI * k) / half))
    );
  });
  const sum = taps.reduce((a, b) => a + b, 0);
  const lo = signal(x.length, (i) => {
    let value = 0;
    for (let k = Math.max(-half, -i); k <= Math.min(half, x.length - 1 - i); k++)
      value += x[i + k] * taps[k + half];
    return value / sum;
  });
  return { lo, hi: x.map((v, i) => v - lo[i]), full: x };
}
export function route(b: ReturnType<typeof divideSpeech>, choice: Route) {
  const silence = new Float32Array(b.lo.length);
  switch (choice) {
    case 'low':
      return [b.lo, silence];
    case 'high':
      return [silence, b.hi];
    case 'split':
      return [b.lo, b.hi];
    case 'swap':
      return [b.hi, b.lo];
    case 'full':
      return [b.full, b.full];
  }
}

export type Plan = {
  task: 'locate' | 'release';
  repeats: number;
  seed: number;
  comparison: Method;
  stim: Stim;
  snr: number;
  separation: number;
};
export type Trial = { az: number; method: Method; target: string; seed: number };
export type Session = { plan: Plan; trials: Trial[]; answers: string[]; demo: boolean };
export function createSession(plan: Plan): Session {
  const { task, repeats, comparison, seed, separation } = plan;
  if (
    !Number.isInteger(seed) ||
    seed < 1 ||
    seed > 999999 ||
    !Number.isInteger(repeats) ||
    repeats < 1 ||
    repeats > 10
  )
    throw new Error('请检查随机种子或轮数。');
  if (
    task === 'release' &&
    (!Number.isFinite(separation) || Math.abs(separation) < 15 || Math.abs(separation) > 180)
  )
    throw new Error('分开条件至少需要 15° 的间隔。');
  const rand = random(seed),
    trials: Trial[] = [];
  const digits = () => range(3, () => Math.floor(rand() * 10)).join('');
  for (let i = 0; i < repeats; i++) {
    const block: Trial[] = [];
    if (task === 'locate') {
      for (const az of directions) {
        const noiseSeed = Math.floor(rand() * 4294967296);
        for (const method of new Set<Method>(['hrtf', comparison]))
          block.push({ az, method, target: String(az), seed: noiseSeed });
      }
    } else {
      for (const az of [0, separation])
        block.push({ az, method: 'hrtf', target: digits(), seed: Math.floor(rand() * 4294967296) });
    }
    for (let k = block.length - 1; k > 0; k--) {
      const j = Math.floor(rand() * (k + 1));
      [block[k], block[j]] = [block[j], block[k]];
    }
    trials.push(...block);
  }
  return { plan: { ...plan }, trials, answers: [], demo: false };
}
export function submit(s: Session, answer: string) {
  if (
    s.answers.length >= s.trials.length ||
    (s.plan.task === 'locate' ? !directions.some((a) => String(a) === answer) : !/^\d{3}$/.test(answer))
  )
    throw new Error('作答不完整或本轮已结束。');
  s.answers.push(answer);
}
export function simulate(plan: Plan) {
  const s = createSession(plan);
  s.demo = true;
  const rng = random(plan.seed ^ 0x4e335532);
  for (const t of s.trials) {
    if (plan.task === 'locate') {
      const spread = { hrtf: 40, left: 105, right: 105, both: 55, itd: 65, ild: 65, conflict: 115, none: 180 }[
        t.method
      ];
      const az = t.method === 'none' ? 0 : t.az;
      submit(s, String(nearest(az + spread * (2 * rng() - 1))));
    } else {
      const p = 1 / (1 + Math.exp(-(plan.snr + 8 + (t.az ? 3 : 0)) / 3));
      submit(s, [...t.target].map((v) => (rng() < p ? v : Math.floor(10 * rng()))).join(''));
    }
  }
  return s;
}
const hemisphere = (v: number) => Math.sign(90 - Math.abs(wrap(v)));
export function rows(s: Session) {
  const location = s.plan.task === 'locate';
  return s.answers.map((answer, i) => {
    const t = s.trials[i],
      a = Number(answer);
    const opposite = hemisphere(t.az) * hemisphere(a);
    return {
      ...t,
      answer,
      trial: i + 1,
      hit: answer === t.target,
      condition: location ? methods[t.method] : t.az === 0 ? '同向' : '分开',
      error: location ? wrap(a - t.az) : null,
      confusion: location && opposite !== 0 ? opposite < 0 : null,
      words: location ? null : [...answer].filter((v, k) => v === t.target[k]).length,
    };
  });
}
export function summary(s: Session) {
  const data = rows(s);
  const groups = [
    ...new Set(s.plan.task === 'locate' ? [methods.hrtf, methods[s.plan.comparison]] : ['同向', '分开']),
  ];
  return groups.map((condition) => {
    const set = data.filter((r) => r.condition === condition),
      n = set.length;
    const eligible = set.filter((r) => r.confusion !== null);
    return {
      condition,
      n,
      rate: n ? set.filter((r) => r.hit).length / n : null,
      mae: n && s.plan.task === 'locate' ? set.reduce((acc, r) => acc + Math.abs(r.error!), 0) / n : null,
      eligible: eligible.length,
      confused: eligible.filter((r) => r.confusion).length,
      wordRate: n && s.plan.task === 'release' ? set.reduce((acc, r) => acc + r.words!, 0) / (n * 3) : null,
    };
  });
}
export function releaseDifference(s: Session) {
  if (s.plan.task !== 'release' || s.answers.length !== s.trials.length) return null;
  const [a, b] = summary(s);
  return 100 * (b.rate! - a.rate!);
}
export function csv(s: Session) {
  const p = s.plan,
    loc = p.task === 'locate';
  return [
    'source,task,seed,repeats,trial,stimulus_seed,signal,condition,render,source_deg,answer_deg,signed_error_deg,absolute_error_deg,front_back_crossing,masker_deg,snr_db,target1,target2,target3,answer1,answer2,answer3,words,correct',
    ...rows(s).map((r) =>
      [
        s.demo ? 'demo' : 'real',
        p.task,
        p.seed,
        p.repeats,
        r.trial,
        r.seed,
        loc ? p.stim : 'digits',
        r.condition,
        r.method,
        loc ? r.az : 0,
        loc ? r.answer : '',
        r.error ?? '',
        r.error === null ? '' : Math.abs(r.error),
        r.confusion === null ? '' : Number(r.confusion),
        loc ? '' : r.az,
        loc ? '' : p.snr,
        ...(loc ? Array(6).fill('') : [...r.target, ...r.answer]),
        r.words ?? '',
        Number(r.hit),
      ].join(','),
    ),
  ].join('\r\n');
}
