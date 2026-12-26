import test from 'node:test';
import assert from 'node:assert/strict';
import { db, fs, rms, sine, wave } from '../src/lib/studio/core.ts';
import {
  program,
  processAudio,
  steadyGain,
  stimulus,
  mappedFrequency,
  monitorGains,
  waveFile,
  gainCSV,
  bins,
  hop,
} from '../src/lib/hearing-aid.ts';

function near(actual, expected, tol = 1e-5) {
  assert.ok(Math.abs(actual - expected) < tol, actual + ' should be within ' + tol + ' of ' + expected);
}
function tone(freq, amp = 0.1) {
  return wave(0.6, (t) => sine(freq, t) * amp);
}
const centre = (x) => x.subarray(1000, x.length - 1000);
function peakBin(a) {
  const row = a.after.slice(30 * bins, 31 * bins);
  return (row.indexOf(Math.max(...row)) * fs) / 512;
}
test('unity gain preserves partial frames and both clip boundaries', () => {
  for (const length of [1, 97, 512, 3171]) {
    const x = Float32Array.from({ length }, (_, i) => 0.3 * Math.cos(i * i));
    const a = processAudio(x, program(1));
    assert.equal(a.output.length, x.length);
    assert.equal(a.frames.length, Math.ceil(length / hop));
    for (let i = 0; i < x.length; i++) near(a.output[i], x[i], 1e-6);
  }
  assert.throws(() => processAudio(new Float32Array(0), program()));
});
test('boosts act on independent bands with compression disabled', () => {
  const p = program(1);
  p.bands[2].boost = 12;
  for (const freq of [250, 500, 1000, 2000, 4000, 6000]) {
    const x = tone(freq),
      a = processAudio(x, p);
    near(db(rms(centre(a.output)) / rms(centre(x))), freq === 1000 ? 12 : 0, 0.015);
    near(a.frames[20].input[[250, 500, 1000, 2000, 4000, 6000].indexOf(freq)], db(0.1 / Math.SQRT2), 0.01);
  }
});
test('single-knee compression reduces changes above threshold only', () => {
  const b = { knee: -40, ratio: 2, boost: 10 };
  const out = (v) => v + steadyGain(v, b, true);
  near(out(-40) - out(-50), 10);
  near(out(-20) - out(-30), 5);
  near(steadyGain(-20, b, false), 10);
  near(steadyGain(-10, { ...b, ratio: 1 }, true), 10);
  const compressed = (amp) => rms(centre(processAudio(tone(1000, amp), program()).output));
  // Both RMS levels (-37 and -17 dBFS) must sit above the -42 dBFS knee.
  near(db(compressed(0.2) / compressed(0.02)), 10, 0.025);
  // A -43 dBFS tone spends the first 1 dB below the knee.
  near(db(compressed(0.1) / compressed(0.01)), 10.505, 0.025);
});
test('gain recovers faster at 40 ms than at 500 ms after strong tone', () => {
  const x = stimulus('level');
  const response = (n) => processAudio(x, program(n)).frames;
  const fast = response(2),
    slow = response(3);
  for (const a of [fast, slow]) {
    near(a[50].input[2], -48, 0.01);
    near(a[170].input[2], -16, 0.01);
    near(a[170].gains[2], 8 - (22 * 2) / 3, 0.01);
    near(a[260].time, 2.08);
  }
  assert.ok(fast[260].gains[2] > 5);
  assert.ok(slow[260].gains[2] < -4);
});
test('frequency compression remaps the reconstructed signal only above cutoff', () => {
  const p = program(4);
  for (const f of [1000, 3000, 4000, 6000, 7000]) {
    const a = processAudio(tone(f), p);
    const expected = f <= 3000 ? f : 3000 + (f - 3000) / 2;
    near(mappedFrequency(f, p), expected);
    near(peakBin(a), expected);
    assert.ok(a.outputRms > 0.02 && a.outputRms < 0.2);
  }
  p.factor = 1;
  const x = stimulus('sweep');
  const a = processAudio(x, p);
  near(rms(a.output.map((v, i) => v - x[i])), 0, 1e-6);
});
test('RMS matching and shared headroom limit both monitor signals', () => {
  const p = program(1);
  p.bands[4].boost = 24;
  const a = processAudio(tone(4000, 0.8), p);
  for (const match of [false, true]) {
    const [x, y] = monitorGains(a, match);
    assert.ok(x * a.inputPeak <= 0.200001 && y * a.outputPeak <= 0.200001);
    if (match) near(a.inputRms * x, a.outputRms * y);
    else near(x, y);
  }
});
test('WAV is mono PCM at the chosen listening level, CSV reports six bands per frame', () => {
  const a = processAudio(tone(1000), program());
  const scale = monitorGains(a, true)[1],
    bytes = waveFile(a.output, scale);
  const data = new DataView(bytes);
  assert.equal(data.getUint16(22, true), 1);
  assert.equal(data.getUint32(24, true), fs);
  assert.equal(data.getUint16(34, true), 16);
  assert.equal(data.getUint32(40, true), 2 * a.output.length);
  assert.equal(data.byteLength, 44 + 2 * a.output.length);
  near(data.getInt16(46, true) / 32767, a.output[1] * scale, 1 / 32767);
  const rows = gainCSV(a).split('\r\n');
  assert.equal(rows.length, a.frames.length + 1);
  assert.ok(rows.every((row) => row.split(',').length === 13));
  near(Number(rows[2].split(',')[0]), 0.008);
  near(Number(rows[21].split(',')[9]), a.frames[20].gains[2], 0.0001);
});
test('silence remains finite through all processing stages', () => {
  const a = processAudio(new Float32Array(3136), { ...program(), lower: true });
  assert.ok(a.output.every((n) => n === 0));
  assert.deepEqual(monitorGains(a, true), [1, 1]);
  assert.doesNotMatch(gainCSV(a), /Infinity|NaN/);
});
