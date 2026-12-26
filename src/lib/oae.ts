// Fictional OAE observations. SPL values are stored in dB, waveform samples in µPa.
export type Method = 'dp' | 'te';
export const ears = ['右耳', '左耳'];
export const methods = { dp: 'DPOAE', te: 'TEOAE' };
export const dpFrequencies = [1000, 1500, 2000, 3000, 4000, 6000];
export const teFrequencies = [1000, 1500, 2000, 3000, 4000];
export const averages = [16, 32, 64, 128, 256];
export interface Conditions {
  noise: number;
  count: number;
}
export interface DPSettings extends Conditions {
  phase: number;
  ratio: number;
}
export interface TESettings extends Conditions {
  start: number;
  end: number;
}
export const standardDP: DPSettings = { noise: 0, count: 64, phase: 0, ratio: 1.2 };
export const standardTE: TESettings = { noise: 0, count: 64, start: 2, end: 18 };
const log = (n: number) => 20 * Math.log10(Math.max(n, 1e-12));
export function noiseOffset({ noise, count }: Conditions) {
  return noise - 10 * Math.log10(count / 64);
}
export function sumOfSources(phase: number) {
  return Math.hypot(1 + 0.8 * Math.cos((phase * Math.PI) / 180), 0.8 * Math.sin((phase * Math.PI) / 180));
}
export function primaries(f2: number, ratio: number) {
  const f1 = f2 / ratio;
  return { f1, f2, dp: 2 * f1 - f2 };
}
export interface Band {
  hz: number;
  response: number;
  floor: number;
  snr: number;
  correlation?: number;
}
function band(hz: number, response: number, floor: number): Band {
  return { hz, response, floor, snr: response - floor };
}
// Figure 4 in the OAE entry. Only a hypothetical change in relative phase is
// added to the response. Changing the primary ratio only relabels the analysis frequency.
const emission = [-4, -5, -2, -7, -12, -8],
  noiseFloor = [-14, -15, -14, -16, -15, -18];
export function dpgram(p: DPSettings, loss: number[] = []) {
  const change = log(sumOfSources(p.phase) / sumOfSources(0));
  return dpFrequencies.map((f2, i) => ({
    ...band(f2, emission[i] + change - (loss[i] ?? 0), noiseFloor[i] + noiseOffset(p)),
    ...primaries(f2, p.ratio),
  }));
}

const rate = 24; // samples per ms
export const times = Array.from({ length: 20 * rate }, (_, i) => i / rate);
const rms = (x: number[]) => Math.sqrt(x.reduce((acc, v) => acc + v * v, 0) / x.length);
function normalize(x: number[], level: number) {
  const scale = (20 * 10 ** (level / 20)) / rms(x);
  return x.map((v) => v * scale);
}
function noiseTemplate(hz: number, seed: number, level: number) {
  // Fixed narrow-band interference patterns keep repeated comparisons reproducible.
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const tones = Array.from({ length: 24 }, () => ({
    hz: hz * (0.84 + 0.32 * random()),
    phase: random() * 2 * Math.PI,
  }));
  return normalize(
    times.map((t) => tones.reduce((acc, v) => acc + Math.sin(v.phase + (2 * Math.PI * v.hz * t) / 1000), 0)),
    level,
  );
}
function makeTemplate(hz: number, i: number) {
  const center = [11, 9, 7, 5.5, 4][i];
  const env = (t: number) => Math.exp(-0.5 * ((t - center) / (center * 0.2)) ** 2);
  const signal = normalize(
    times.map((t) => env(t) * Math.cos((2 * Math.PI * hz * (t - center)) / 1000)),
    [1, 3, 4, 0, -4][i],
  );
  const level = [-6, -9, -11, -11, -12][i];
  return { signal, na: noiseTemplate(hz, i + 23, level), nb: noiseTemplate(hz, i + 202, level) };
}
let templates: ReturnType<typeof makeTemplate>[] | undefined;
export function splitBuffers(a: number[], b: number[], p: TESettings) {
  const from = Math.round(p.start * rate),
    to = Math.round(p.end * rate);
  const mean = a.map((v, i) => (v + b[i]) / 2),
    difference = a.map((v, i) => (v - b[i]) / 2);
  const segment = (x: number[]) => x.slice(from, to);
  const centered = (x: number[]) => {
    const y = segment(x),
      m = y.reduce((s, v) => s + v, 0) / y.length;
    return y.map((v) => v - m);
  };
  const left = centered(a),
    right = centered(b);
  const denominator = rms(left) * rms(right) * left.length;
  const r = denominator ? left.reduce((s, v, i) => s + v * right[i], 0) / denominator : 0;
  const spl = (x: number[]) => log(rms(segment(x)) / 20);
  return {
    a,
    b,
    mean,
    difference,
    response: spl(mean),
    floor: spl(difference),
    correlation: Math.min(1, Math.max(-1, r)),
  };
}
export function transient(p: TESettings, loss: number[] = []) {
  templates ??= teFrequencies.map(makeTemplate);
  const k = 10 ** (noiseOffset(p) / 20);
  const components = templates.map(({ signal, na, nb }, i) => {
    const gain = 10 ** (-(loss[i] ?? 0) / 20);
    const mix = (noise: number[]) => signal.map((v, j) => v * gain + k * noise[j]);
    const data = splitBuffers(mix(na), mix(nb), p);
    return { ...band(teFrequencies[i], data.response, data.floor), ...data };
  });
  const combine = (key: 'a' | 'b') => times.map((_, i) => components.reduce((s, c) => s + c[key][i], 0));
  const data = splitBuffers(combine('a'), combine('b'), p);
  return { components, full: { ...band(0, data.response, data.floor), ...data } };
}

export const cases = [
  {
    title: '01　双耳对照',
    loss: [
      [0, 0, 0, 0, 0, 0],
      [2, 1, 1, 0, 1, 0],
    ],
  },
  {
    title: '02　两耳差异',
    loss: [
      [0, 0, 0, 0, 0, 0],
      [0, 2, 17, 22, 19, 22],
    ],
  },
  {
    title: '03　整体衰减',
    loss: [
      [22, 20, 20, 18, 21, 24],
      [23, 21, 18, 21, 22, 20],
    ],
  },
];
export const limits = { dp: 4, te: 3 };
export const criterion = { snr: 6, response: -10, floor: -8 };
export const detected = (b: Band) => b.snr >= criterion.snr && b.response >= criterion.response;
export type Verdict = '通过' | '未通过' | '先复测';
export function assess(rows: Band[], method: Method, stable: boolean) {
  const hits = rows.filter(detected).length;
  const quiet = rows.filter((b) => b.floor <= criterion.floor).length;
  const required = limits[method];
  const quality = stable && quiet >= required;
  const verdict: Verdict = !quality ? '先复测' : hits >= required ? '通过' : '未通过';
  const reason = !stable
    ? '探头不稳，先恢复稳定状态，再重新采集。'
    : !quality
      ? '噪声底合格的频带不足。降低环境噪声或增加有效平均次数，再重新采集。'
      : hits >= required
        ? '记录质量和达标频带数均满足本题条件。通过不能排除其他听觉问题。'
        : '记录质量满足要求，达标频带数不足。仅凭这条记录无法确定原因或听力水平。';
  return { hits, quiet, required, quality, verdict, reason };
}
export interface Setup extends Conditions {
  example: number;
  method: Method;
  ear: number;
  stable: boolean;
}
export function measure(p: Setup) {
  const loss = cases[p.example].loss[p.ear];
  const rows: Band[] =
    p.method === 'dp'
      ? dpgram({ ...standardDP, ...p }, loss)
      : transient({ ...standardTE, ...p }, loss).components;
  return { setup: { ...p }, rows, ...assess(rows, p.method, p.stable) };
}
export type RecordOAE = ReturnType<typeof measure>;
export function recordKey(p: Setup) {
  return [p.example, p.method, p.ear].join('-');
}
export function bilateral(records: (RecordOAE | undefined)[]) {
  if (!records[0] || !records[1]) return '待完成双耳';
  const [a, b] = records;
  if (a.setup.example !== b.setup.example || a.setup.method !== b.setup.method || a.setup.ear === b.setup.ear)
    return '条件不匹配';
  if (!a.quality || !b.quality) return '先复测';
  return a.verdict === '通过' && b.verdict === '通过' ? '双耳通过' : '未通过';
}
export function report(records: RecordOAE[]) {
  const header =
    'run,example,method,ear,stable,noise_change_dB,averages,band_or_f2_Hz,f1_Hz,dp_Hz,response_dBSPL,noise_dBSPL,snr_dB,correlation,band_met,quality_ok,te_start_ms,te_end_ms,verdict';
  return [
    header,
    ...records.flatMap(({ setup: p, rows, quality, verdict }, index) =>
      rows.map((v) => {
        const dp = p.method === 'dp' ? primaries(v.hz, standardDP.ratio) : null;
        return [
          index + 1,
          p.example + 1,
          methods[p.method],
          p.ear ? 'L' : 'R',
          Number(p.stable),
          p.noise,
          p.count,
          v.hz,
          dp?.f1.toFixed(2),
          dp?.dp.toFixed(2),
          v.response.toFixed(4),
          v.floor.toFixed(4),
          v.snr.toFixed(4),
          v.correlation?.toFixed(5),
          Number(detected(v)),
          Number(quality),
          dp ? '' : standardTE.start,
          dp ? '' : standardTE.end,
          verdict,
        ].join(',');
      }),
    ),
  ].join('\r\n');
}

// Carry only reproducible simulator inputs into the ABR lab.
export function encodeOAE(p: Setup) {
  return [p.example, p.method, p.ear, Number(p.stable), p.noise, p.count].join(',');
}
export function decodeOAE(raw: string | null) {
  const parts = raw?.split(',');
  if (parts?.length !== 6 || parts.some(v=>!v)) return;
  const [example,method,ear,stable,noise,count] = parts;
  if (method !== 'dp' && method !== 'te') return;
  const p: Setup = {example:Number(example),method,ear:Number(ear),stable:stable==='1',noise:Number(noise),count:Number(count)};
  if (!Number.isInteger(p.example) || !cases[p.example] || ![0,1].includes(p.ear) ||
      !Number.isInteger(p.noise) || p.noise < -6 || p.noise > 18 || !averages.includes(p.count) ||
      encodeOAE(p) !== raw) return;
  return measure(p);
}
