// Synthetic adult 226 Hz teaching examples. Shapes label fixtures, never a diagnostic classifier.
export const ears = ['右耳', '左耳'];
export const types = ['A', 'As', 'Ad', 'B', 'C'] as const;
export type Curve = { volume: number; peak: number; height: number; sigma: number };
export const knobs = [
  ['volume', '等效耳道容积', 0.1, 4.5, 0.05],
  ['peak', '峰压', -250, 50, 5],
  ['height', '补偿峰高', 0, 2.5, 0.05],
  ['sigma', '曲线展宽 σ', 35, 110, 5],
] as const;

// Pass only the current simulated ear and four curve parameters between labs.
export function encodeCurve(ear: number, curve: Curve) {
  return [ear, ...knobs.map(([id]) => curve[id])].join(',');
}
export function decodeCurve(raw: string | null) {
  const parts = raw?.split(',');
  if (!parts || parts.length !== 5 || !parts.every((s) => /^-?\d+(?:\.\d+)?$/.test(s))) return;
  const [ear, ...values] = parts.map(Number);
  if ((ear !== 0 && ear !== 1) || !knobs.every(([, , min, max], i) => values[i] >= min && values[i] <= max)) return;
  const [volume, peak, height, sigma] = values;
  return { ear, curve: { volume, peak, height, sigma } };
}
export type Example = Curve & { shape: (typeof types)[number]; detail: string; check: string };
function example(
  shape: Example['shape'],
  volume: number,
  peak: number,
  height: number,
  sigma: number,
  detail: string,
  check: string,
): Example {
  return { shape, volume, peak, height, sigma, detail, check };
}
export const examples = [
  example(
    'A',
    0.7,
    0,
    1,
    70,
    '峰位接近环境压力，扣除耳道贡献后峰高为 1.00 mmho。',
    '单峰不能说明听阈一定正常。',
  ),
  example(
    'C',
    1.05,
    -185,
    0.78,
    65,
    '峰向负压侧移动。比较 0 daPa 处与峰压处的导纳。',
    '峰压偏负只是一条线索，不能据此判断有无积液。',
  ),
  example(
    'As',
    1.15,
    -10,
    0.18,
    62,
    '峰位接近环境压力，扣除耳道贡献后只剩一个浅峰。',
    '低峰可反映活动度较小，不能据此确定病因。',
  ),
  example(
    'Ad',
    0.95,
    5,
    2.35,
    55,
    '峰位接近环境压力，峰高明显大于本组的 A 型示例。',
    '高峰可能有多种解释，需结合耳镜和测听。',
  ),
  example('B', 1.1, 0, 0, 70, '曲线近似平坦，容积与有峰示例相近。', '可结合耳镜等资料评估中耳积液等可能。'),
  example(
    'B',
    3.9,
    0,
    0,
    70,
    '同样是平坦图，这个示例的等效容积较大。',
    '还需结合耳镜核对鼓膜状态或通气管情况。',
  ),
  example(
    'B',
    0.2,
    0,
    0,
    70,
    '平坦图伴很小的等效容积，先考虑测量质量。',
    '应先排查探头贴壁或堵塞等因素，不能只按图形判断中耳状态。',
  ),
  example(
    'A',
    1.25,
    -15,
    0.88,
    58,
    '等效耳道容积比第一组右耳大，补偿后仍有明确单峰。',
    '原始曲线高度也受到耳道空气的影响。',
  ),
];
export const pairs = ['单峰与负压峰', '低峰与高峰', '平坦图的容积差', '小容积与单峰'];
export const pressures = Array.from({ length: 121 }, (_, i) => -400 + 5 * i);
export function admittance(c: Curve, q: number, corrected = false) {
  const gaussian = Math.exp(-0.5 * ((q - c.peak) / c.sigma) ** 2);
  return (corrected ? 0 : c.volume) + c.height * gaussian;
}
export function measures(c: Curve) {
  const valid = c.height > 0;
  const width = 2 * Math.sqrt(2 * Math.log(2)) * c.sigma;
  return {
    volume: c.volume,
    peak: valid ? c.peak : null,
    compliance: valid ? c.height : null,
    width: valid ? width : null,
  };
}
export function sweepCSV(c: Curve, ear: number, caseNumber: number) {
  const m = measures(c);
  return [
    'pair,ear,probe_Hz,pressure_daPa,raw_mmho,compensated_mmho,ECV_mL,TPP_daPa,Ytm_mmho,TW_daPa',
    ...[...pressures]
      .reverse()
      .map((q) =>
        [
          caseNumber + 1,
          ear === 0 ? 'R' : 'L',
          226,
          q,
          admittance(c, q).toFixed(5),
          admittance(c, q, true).toFixed(5),
          m.volume,
          m.peak,
          m.compliance,
          m.width?.toFixed(2),
        ].join(','),
      ),
  ].join('\r\n');
}

// Reflex examples are separate from the tympanogram pairs. No audio is synthesized.
export const routes = [
  { stim: 0, probe: 0 },
  { stim: 0, probe: 1 },
  { stim: 1, probe: 1 },
  { stim: 1, probe: 0 },
];
export const frequencies = [500, 1000, 2000],
  low = 70,
  high = 100,
  step = 5;
export const patterns = ['双侧均可引出', '部分条件未检出'];
const limits: (number | null)[][][] = [
  [
    [80, 85, 85],
    [90, 90, 95],
    [85, 80, 90],
    [90, 85, 95],
  ],
  [
    [85, 90, 95],
    [95, 95, 100],
    [95, 100, null],
    [null, null, null],
  ],
];
export type Trial = { level: number; change: number; detected: boolean };
export const criterion = 0.02;
export function trial(pattern: number, route: number, frequency: number, level: number): Trial {
  const threshold = limits[pattern][route][frequency];
  const change =
    threshold === null
      ? 0.003
      : level < threshold
        ? level === threshold - step
          ? 0.009
          : 0.003
        : 0.026 + (level - threshold) * 0.003;
  return { level, change, detected: change >= criterion };
}
export const time = Array.from({ length: 151 }, (_, i) => i * 10);
export function waveform(signal: Trial, repeat: number) {
  // Display admittance reduction as a negative deflection. Modest, deterministic baseline ripple.
  return time.map((t) => {
    const active = t < 300 ? 0 : t <= 1000 ? 1 - Math.exp(-(t - 300) / 64) : Math.exp(-(t - 1000) / 110);
    return -signal.change * active + 0.0006 * Math.sin(t / 19 + repeat * 2) + 0.0004 * Math.cos(t / 37);
  });
}
export function result(history: Trial[]) {
  const misses = (level: number) => history.filter((v) => v.level === level && !v.detected).length;
  for (let l = low; l <= high; l += step) {
    const hits = history.filter((v) => v.level === l && v.detected).length;
    if (hits >= 2 && misses(l - step) > 0) return { status: 'threshold', level: l } as const;
  }
  if (misses(high) >= 2) return { status: 'absent', level: high } as const;
  return { status: 'open', level: null } as const;
}
export function completeSeries(history: Trial[], pattern: number, route: number, frequency: number) {
  if (result(history).status !== 'open') return;
  for (let level = low; level <= high; level += step) {
    const item = trial(pattern, route, frequency, level);
    if (!history.some((v) => v.level === level)) history.push(item);
    if (item.detected || level === high) {
      if (result(history).status === 'open') history.push({ ...item });
      break;
    }
  }
}
export function advice(history: Trial[]) {
  const conclusion = result(history);
  if (conclusion.status === 'threshold')
    return `反射阈为 ${conclusion.level} dB HL。该级已两次检出，低 5 dB 未检出。`;
  if (conclusion.status === 'absent') return '模拟上限 100 dB HL 两次未检出。记录该上限下未检出，阈值未知。';
  if (!history.length) return '选择激发耳和探测耳，点击模拟激发。每一组耳别与频率单独记录。';
  const lowest = history.filter((v) => v.detected).sort((a, b) => a.level - b.level)[0];
  if (!lowest)
    return history.some((v) => v.level === high)
      ? '请在模拟上限再验证一次。'
      : '本次未检出，可在模型中升高 5 dB 再试。';
  if (!history.some((v) => v.level === lowest.level - step))
    return `已在 ${lowest.level} dB HL 检出。再试 ${lowest.level - step} dB HL，寻找反应下界。`;
  return `低一级未检出。请在 ${lowest.level} dB HL 重复，验证反应。`;
}
export function reflexCSV(records: Trial[][], pattern: number) {
  return [
    'pattern,stimulus_ear,probe_ear,probe_Hz,elicitor_Hz,trial,level_dBHL,change_mmho,detected,series_status,threshold_dBHL,limit_dBHL',
    ...records.flatMap((history, k) => {
      const route = routes[Math.floor(k / frequencies.length)],
        outcome = result(history);
      return history.map((v, i) =>
        [
          pattern + 1,
          route.stim ? 'L' : 'R',
          route.probe ? 'L' : 'R',
          226,
          frequencies[k % frequencies.length],
          i + 1,
          v.level,
          v.change.toFixed(3),
          Number(v.detected),
          outcome.status,
          outcome.status === 'threshold' ? outcome.level : '',
          high,
        ].join(','),
      );
    }),
  ].join('\r\n');
}

// Figure 4: normalized one-port load, Re(Z/Z0) = 1. A=1-|r|².
export const stiffness = (q: number, mid: number) => 1 + ((q - mid) / 180) ** 2;
export const resonance = (q: number, mid: number) => 1000 * Math.sqrt(stiffness(q, mid));
export function absorb(f: number, q: number, mid: number) {
  const u = f / 1000,
    x = u - stiffness(q, mid) / u;
  return 4 / (4 + x * x);
}
export const spectrum = Array.from({ length: 101 }, (_, i) => 250 * 2 ** (i / 20));
export function quizOrder() {
  const order = [0, 1, 2, 3, 4, 5, 6];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
