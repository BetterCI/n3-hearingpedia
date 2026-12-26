// Fictional adult teaching responses. The three parameters are independent of PTA or ABR.
export interface Model {
  quiet: number | null;
  cap: number;
  snr: number | null;
}
export const ears = ['右耳', '左耳'];
export const units = { quiet: 'dB HL', noise: 'dB SNR' };
export type Environment = keyof typeof units;
function ear(quiet: number | null, cap: number, snr: number | null): Model {
  return { quiet, cap, snr };
}
export const models: Record<string, [Model, Model]> = {
  demo: [ear(30, 0.98, -3), ear(30, 0.7, 1)],
  '01': [ear(35, 0.96, -1), ear(10, 0.98, -3)],
  '02': [ear(25, 0.84, 2), ear(30, 0.8, 3)],
  '03': [ear(10, 0.98, -3), ear(10, 0.98, -3)],
  '04': [ear(55, 0.72, 6), ear(40, 0.8, 4)],
  '05': [ear(15, 0.96, -2), ear(null, 0.4, null)],
  '06': [ear(10, 0.96, -2), ear(20, 0.58, 8)],
  '07': [ear(10, 0.96, 4), ear(10, 0.96, 4)],
};
export const counts = [25, 50, 100];
export const steps = 24;
export const originalPattern = [1, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1];
export function percent(model: Model, env: Environment, x: number) {
  const quiet = env === 'quiet',
    k = quiet ? 0.2 : 0.45;
  const target = quiet ? model.quiet : model.snr;
  const upper = quiet ? model.cap : target === null ? 0.4 : 1;
  // At x = target the raw probability, not half of the ceiling, is 0.50.
  const midpoint = target === null ? (quiet ? 72 : 6) : target + Math.log(2 * upper - 1) / k;
  return (100 * upper) / (1 + Math.exp(-k * (x - midpoint)));
}
export function wilson(hits: number, total: number) {
  if (!Number.isInteger(total) || total < 1 || !Number.isInteger(hits) || hits < 0 || hits > total)
    throw new RangeError('invalid score');
  const p = hits / total,
    z = 1.96,
    d = 1 + (z * z) / total;
  const mid = (p + (z * z) / (2 * total)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total))) / d;
  return {
    hits,
    total,
    rate: 100 * p,
    low: 100 * Math.max(0, mid - half),
    high: 100 * Math.min(1, mid + half),
  };
}
export function recognition(m: Model, level: number, count: number) {
  return wilson(Math.round((count * percent(m, 'quiet', level)) / 100), count);
}
export function summary(m: Model) {
  return { quiet: m.quiet, words: recognition(m, 70, 25), snr: m.snr, atZero: percent(m, 'noise', 0) };
}
const vocabulary =
  '春天 白云 火车 星星 河水 玻璃 苹果 书包 铅笔 小船 桌子 窗户 手机 森林 雨伞 花园 毛巾 相机 小鸟 天空 高山 太阳 牛奶 蛋糕 电灯 飞机 公园 足球 海洋 茶杯 朋友 衣服 水果 月亮 花朵 楼梯 眼镜 西瓜 皮球 开门 白纸 瓶子 汽车 开心 蜜蜂 熊猫 晚饭 沙发 蓝天 路灯 秋天 清晨 手表 小河 大门 石头 牙刷 奶茶 冰箱 书店 画笔 电池 信封 蘑菇 楼房 斑马 香水 杯子 头发 果汁 雪花 大象 电车 围巾 阳光 城市 红旗 学校 照片 火山 冬天 蜡烛 树叶 草地 海风 面包 枕头 彩虹 米饭 厨房 桃子 衬衫 鼓声 耳机 白菜 香皂 苹果树 书架 铃声 滑梯'.split(
    ' ',
  );
function token(i: number, correct: boolean) {
  return {
    word: vocabulary[i],
    reply: correct ? vocabulary[i] : i % 3 === 0 ? '未复述' : vocabulary[(i + 17) % vocabulary.length],
    correct,
  };
}
export function wordList(hits: number, count: number) {
  return Array.from({ length: count }, (_, i) => token(i, (i * 37 + 11) % count < hits));
}
export type Trial = ReturnType<typeof token> & { level: number; next: number; clipped: boolean };
export function track(id: string, side: number, env: Environment) {
  const m = models[id][side],
    quiet = env === 'quiet';
  const step = quiet ? 5 : 2,
    min = quiet ? 0 : -16,
    max = quiet ? 100 : 16;
  let level = quiet ? 50 : 0;
  const trials: Trial[] = [];
  // Use fixed response quantiles across ears to keep comparisons reproducible.
  const draws = [
    0.34, 0.12, 0.72, 0.2, 0.65, 0.49, 0.84, 0.37, 0.17, 0.73, 0.24, 0.51, 0.92, 0.27, 0.48, 0.8, 0.13, 0.42,
    0.7, 0.33, 0.63, 0.22, 0.82, 0.56,
  ];
  for (let i = 0; i < steps; i++) {
    const correct =
      id === 'demo' && !quiet && side === 0 ? !!originalPattern[i] : draws[i] * 100 < percent(m, env, level);
    const candidate = level + (correct ? -step : step);
    const next = Math.min(max, Math.max(min, candidate));
    trials.push({ ...token(i, correct), level, next, clipped: next !== candidate });
    level = next;
  }
  return trials;
}
export function estimate(rows: Trial[], target: number | null) {
  if (rows.length !== steps || target === null) return null;
  const retained = rows.slice(4);
  if (retained.some((t) => t.clipped) || !retained.some((t) => t.correct) || retained.every((t) => t.correct))
    return null;
  return retained.reduce((a, r) => a + r.level, 0) / retained.length;
}
export const nameOf = (id: string, side: number) => (id === 'demo' ? ['曲线 A', '曲线 B'][side] : ears[side]);
export function trialsCSV(rows: Trial[], id: string, side: number, env: Environment) {
  return [
    'profile,side,condition,unit,trial,level,word,reply,correct,next_level,clamped,after_warmup',
    ...rows.map((r, i) =>
      [
        id,
        nameOf(id, side),
        env,
        units[env],
        i + 1,
        r.level,
        r.word,
        r.reply,
        Number(r.correct),
        r.next,
        Number(r.clipped),
        Number(i >= 4),
      ].join(','),
    ),
  ].join('\r\n');
}
// Matched-length digital noise and speech. One common peak scale retains their RMS ratio.
export function mixSpeech(samples: Float32Array, snr: number) {
  let seed = 2026,
    energy = 0,
    noiseEnergy = 0;
  const noise = new Float32Array(samples.length),
    output = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise[i] = seed / 2147483648 - 1;
    energy += samples[i] ** 2;
    noiseEnergy += noise[i] ** 2;
  }
  const scale = Math.sqrt(energy / (noiseEnergy || 1)) * 10 ** (-snr / 20);
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    output[i] = samples[i] + scale * noise[i];
    peak = Math.max(peak, Math.abs(output[i]));
  }
  const gain = peak ? 0.15 / peak : 0;
  return { output: output.map((v) => v * gain), gain };
}
