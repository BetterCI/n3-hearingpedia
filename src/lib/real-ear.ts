// Numerical teaching examples from the four original figures in 真耳测量.
// All levels are simulated. These arrays do not implement a fitting prescription.
export const bands = [250, 500, 1000, 2000, 4000, 6000];
export const levels = [55, 65, 75];
export const thresholds = [38, 44, 49, 57, 66, 70];
const offsets = [-10, -11, -16, -21, -26, -30];
const midGains = [12, 18, 27, 34, 42, 44];
export const tolerance = 2;
export const exercises = [
  {
    title: '高频偏低',
    description: '先定位轻声下偏差最大的频带，再检查同一频带的强声。',
    errors: [
      [-1, -1, -3, -5, -7, -6],
      [0, -1, -2, -4, -6, -5],
      [1, 0, -1, -2, -4, -3],
    ],
  },
  {
    title: '中声吻合，强弱声分离',
    description: '普通声已吻合。试试只改变强弱声之间的输出差。',
    errors: [
      [-1, -2, -3, -4, -4, -3],
      [0, 0, 0, 0, 0, 0],
      [1, 2, 3, 4, 4, 3],
    ],
  },
  {
    title: '高低频偏差相反',
    description: '正负偏差会互相抵消。观察均方根误差，检查每个频带。',
    errors: [
      [6, 4, 2, -2, -4, -6],
      [6, 4, 2, -2, -4, -6],
      [6, 4, 2, -2, -4, -6],
    ],
  },
];
export type Adjustment = { gain: number; balance: number };
export const neutral = (): Adjustment[] => bands.map(() => ({ gain: 0, balance: 0 }));
export function mapping(exercise: number, settings: Adjustment[]) {
  return levels.map((level, row) =>
    bands.map((hz, i) => {
      const input = level + offsets[i];
      const target = input + midGains[i] - (level - 65) / 2;
      const original = target + exercises[exercise].errors[row][i];
      const { gain, balance } = settings[i];
      // Positive balance narrows the output span while holding the 65 dB midpoint.
      const response = original + gain + (balance * (65 - level)) / 10;
      return {
        level,
        hz,
        input,
        threshold: thresholds[i],
        target,
        original,
        gain,
        balance,
        response,
        error: response - target,
      };
    }),
  );
}
export type Mapping = ReturnType<typeof mapping>;
export function score(matrix: Mapping) {
  const all = matrix.flat();
  const worst = all.reduce((a, b) => (Math.abs(b.error) > Math.abs(a.error) ? b : a));
  return {
    rms: Math.sqrt(all.reduce((s, v) => s + v.error ** 2, 0) / all.length),
    mean: all.reduce((s, v) => s + v.error, 0) / all.length,
    hits: all.filter((v) => Math.abs(v.error) <= tolerance).length,
    total: all.length,
    worst,
  };
}
export function exportCSV(matrix: Mapping, exercise: number) {
  const header =
    'exercise,input_total_dBSPL,frequency_Hz,input_band_dBSPL,threshold_dBSPL,target_dBSPL,initial_REAR_dBSPL,offset_dB,balance_dB,adjusted_REAR_dBSPL,error_dB,within_2dB';
  const rows = matrix
    .flat()
    .map((v) =>
      [
        exercise + 1,
        v.level,
        v.hz,
        v.input,
        v.threshold,
        v.target,
        v.original,
        v.gain,
        v.balance,
        v.response,
        v.error,
        Number(Math.abs(v.error) <= tolerance),
      ].join(','),
    );
  return [header, ...rows].join('\r\n');
}

// Figure 1 uses separate equal-level tones, unlike the broadband signal in figure 3.
export const toneBands = [250, 500, 1000, 2000, 3000, 4000, 6000];
const unaided = [0, 1, 3, 9, 15, 10, 5],
  aided = [8, 13, 20, 24, 26, 24, 18];
export function reference(level: number, delta: number) {
  return toneBands.map((hz, i) => {
    const reug = unaided[i],
      reag = aided[i] + delta;
    return { hz, reug, reag, reig: reag - reug, reur: level + reug, rear: level + reag };
  });
}

// Figure 2, ratio of local pressure to pressure at the idealized reflecting load.
export function pressure(hz: number, mm: number, r: number) {
  const kd = (2 * Math.PI * hz * mm) / 343000;
  return 10 * Math.log10(1 - (4 * r * Math.sin(kd) ** 2) / (1 + r) ** 2);
}
export const firstMinimumMM = (hz: number) => 343000 / (4 * hz);
export const firstMinimumHz = (mm: number) => (mm > 0 ? 343000 / (4 * mm) : Infinity);

// Figure 4. The two directions require a compatible transducer and coupling.
export function conversion(coupler: number, earTarget: number, recd: number) {
  return { ear: coupler + recd, couplerTarget: earTarget - recd };
}
