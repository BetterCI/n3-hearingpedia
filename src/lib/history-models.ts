// Normalised teaching models. No calibrated output or device parameters.
const tau = 2 * Math.PI;
export function stringHz(length: number) {
  if (!(length > 0 && length <= 1)) throw RangeError('length');
  return 220 / length;
}
export function wheel(rpm: number, count: number, alternate: boolean) {
  if (!(rpm > 0 && rpm <= 1200 && Number.isInteger(count) && count >= 4 && count <= 20 && count % 2 === 0))
    throw RangeError('wheel');
  const rate = (rpm * count) / 60;
  const times = Array.from({ length: count }, (_, i) => (i - (alternate && i % 2 ? 0.4 : 0)) / rate);
  return { times, rate, period: (alternate ? 2 : 1) / rate };
}
export function gain(f: number, center: number) {
  return 1 / Math.hypot(1, (f - center) / 35);
}
export function spectrum(index: number, removed: boolean) {
  return [220, 440, 660, 880].map((f, i) => {
    const amplitude = removed && i === index ? 0 : 1 / (i + 1);
    return { f, amplitude, response: amplitude * gain(f, 220 * (index + 1)) };
  });
}
export const delay = (mm: number) => mm / 343; // ms, right minus left
export const mode = (x: number, y: number, m: number) =>
  Math.sin(Math.PI * m * x) * Math.sin(Math.PI * (5 - m) * y);
export const ratio = (steps: number) => 2 ** (steps / 12);
export const earPeak = (f: number) => 0.18 + (0.62 * Math.log2(f / 200)) / 2;
export function plate(n: number, a: number, b: number) {
  const f =
    n === 1
      ? 440 * 2 ** ((a ? 244 : 284) / 1200)
      : n === 2
        ? b
          ? 540
          : 450
        : n === 3
          ? stringHz(a / 100)
          : n === 4
            ? 220 * ratio(a)
            : n === 8
              ? 452
              : n === 14
                ? 400
                : n === 15
                  ? (240 * a) / 100
                  : 440;
  const db = n === 14 ? b : 0;
  const angular = tau * f;
  const partials = spectrum(a, b > 0);
  const disc = n === 9 ? wheel(a, b === 0 ? 12 : b === 1 ? 16 : 12, b === 2) : null;
  // Fourier coefficients of a pair of pulses separated by 0.3 periods or a single pulse.
  const amps = disc
    ? Array.from({ length: Math.floor(4500 * disc.period) }, (_, i) =>
        b === 2 ? Math.cos((Math.PI * 0.6 * (i + 1)) / 2) : 1,
      )
    : [];
  return (t: number, ch: number) => {
    const phase = angular * t;
    switch (n) {
      case 1:
      case 11:
        return t < 0.48
          ? Math.sin(t * tau * 440)
          : t < 0.58
            ? 0
            : Math.sin((t - 0.58) * tau * (n === 1 ? f : 440 + a));
      case 2:
        return Math.sin(phase) * Math.exp(-3 * t) + 0.28 * Math.sin(2.74 * phase) * Math.exp(-6 * t);
      case 3:
      case 4:
      case 15:
        return Math.sin(phase) * Math.exp(-2 * t);
      case 6:
        return (a / 125 + b * 0.12) * Math.sin(phase) * Math.exp(-3 * t);
      case 8:
        return (a ? 1 : 0.36) * Math.sin(phase) * Math.exp(-(a ? 3 : 1.8) * t);
      case 9:
        return (
          amps.reduce(
            (v, g, i) => v + g * Math.sin(tau * (i + 1) * (t / disc!.period - (b === 2 ? 0.15 : 0))),
            0,
          ) / amps.length
        );
      case 10:
        return partials.reduce((v, p) => v + p.response * Math.sin(tau * p.f * t), 0);
      case 14:
        return Math.sin(angular * (t + ((ch ? -1 : 1) * delay(a)) / 2000)) * 10 ** (((ch ? db : -db) - 6) / 40);
      case 16: {
        const freqs = [300, 900, 2100];
        const strength = [0.8, 0.45, 0.65];
        const env = (i: number) => strength[i] * (0.55 + 0.45 * Math.sin(tau * t * (i + 1)));
        return (
          freqs.reduce(
            (v, x, i) => v + (a === 3 || a === i ? env(i) * Math.sin(tau * (x + b * 90) * t) : 0),
            0,
          ) / 2
        );
      }
      case 17: {
        const second = 1500 + (a - 1500) * Math.max(0, 1 - t / 0.35);
        let sample = 0;
        for (let h = 1; h <= 50; h++) {
          const x = h * 120;
          const level = Math.exp(-(((x - 500) / 100) ** 2)) + 0.85 * Math.exp(-(((x - second) / 145) ** 2));
          sample += level * Math.sin(tau * x * t);
        }
        return sample / 4;
      }
      default:
        return 0;
    }
  };
}
export function render(n: number, a: number, b: number, rate = 24000) {
  const wave = plate(n, a, b);
  const count = Math.round(rate * 1.1);
  return Array.from({ length: n === 14 ? 2 : 1 }, (_, ch) =>
    Float32Array.from({ length: count }, (_, i) => {
      const t = i / rate;
      const edge = Math.min(
        1,
        t / 0.018,
        (count - 1 - i) / rate / 0.04,
        ...(n === 1 || n === 11 ? [Math.abs(t - 0.48) / 0.015, Math.abs(t - 0.58) / 0.015] : []),
      );
      return Math.min(0.16, Math.max(-0.16, wave(t, ch) * 0.095 * edge));
    }),
  );
}
