import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from './research-check.mjs';
import { lessons, memory, delayed, focus, sequence } from '../src/lib/research/attention.ts';
import { fs, rms } from '../src/lib/studio/core.ts';
import { init, schedule, pip } from '../src/lib/research/common.ts';
check('virtual-attention-memory', lessons);
test('Stay and switch have identical second-cue and gap distributions for both starting settings', () => {
  const l = lessons[1], p = init(l);
  for (const start of [0, 1]) {
    p[1] = start;
    const s = schedule(l.task, p, 1, 325, true);
    assert.equal(s.rows.length, 16);
    const combinations = new Set();
    const gap = p[2] * fs / 1000;
    for (const t of s.items) {
      const wave = l.task.stimulus(p, t);
      const first = (start + (t.variant >> 2)) % 2, second = (first + t.level) % 2;
      const a = focus(p[0], first, !!(t.variant & 2)), b = focus(p[0], second, !!(t.variant & 1));
      assert.deepEqual(wave.slice(0, fs * 0.12), pip(first ? 1350 : 450, 120));
      const offset = fs * 0.12 + gap;
      assert.deepEqual(wave.slice(offset, offset + a.mix.length), a.mix);
      const secondOnset = offset + a.mix.length + gap;
      assert.deepEqual(wave.slice(secondOnset, secondOnset + fs * 0.12), pip(second ? 1350 : 450, 120));
      assert.deepEqual(wave.slice(-b.mix.length), b.mix);
      assert.equal(l.task.correct(p, t), t.variant & 1);
      combinations.add([t.level, second, t.variant % 4].join());
    }
    assert.equal(combinations.size, 16);
    for (const r of s.rows) {
      r.choice = r.key;
      r.ms = r.level ? 410 : 350;
    }
    s.rows[0].choice = 1 - s.rows[0].key;
    s.rows[0].ms = 6000;
    assert.match(l.task.interpret(s), /60 ms/);
    s.rows.pop();
    assert.match(l.task.interpret(s), /完成全部/);
  }
});
test('Every N-back match is defined by the correct earlier position and cue', () => {
  for (let n = 1; n <= 3; n++)
    for (let i = 1; i <= 128; i++)
      for (const m of [false, true]) {
        const x = memory(n, 5 + (i % 6), m, i);
        assert.equal(m, x.at(-1) === x.at(-1 - n));
        assert.ok(lessons[3].task.cue({ level: n }).includes(String(n)));
      }
});
test('Target gap is isolated to the selected stream, delayed matching preserves reference duration', () => {
  for (const k of [0, 1])
    for (const flag of [false, true]) {
      const a = focus(44, k, flag);
      const mid = 0.3 * fs;
      assert.equal(rms(a.parts[flag ? k : 1 - k].slice(mid - 100, mid + 100)), 0);
      assert.ok(rms(a.parts[flag ? 1 - k : k].slice(mid - 100, mid + 100)) > 0.5);
      const pair = delayed(200, 5, flag, 530, k);
      assert.equal(pair.length, Math.round(fs * 0.64));
      assert.equal(!!rms(pair.slice(0.23 * fs, 0.41 * fs)), !!k);
      assert.equal(
        pair.slice(0, 0.22 * fs).every((x, i) => x === pair[i + 0.42 * fs]),
        !flag,
      );
    }
  const p = init(lessons[1]);
  for (const level of [0, 1])
    for (let variant = 0; variant < 4; variant++) {
      const x = sequence(p, { level, variant });
      const target = (p[1] + level) % 2;
      assert.deepEqual(x.slice(-0.6 * fs), focus(p[0], target, variant % 2 === 1).mix);
    }
});
