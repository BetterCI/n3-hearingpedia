import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { labs } from '../src/lib/history-labs/index.ts';
import { toneWeights } from '../src/lib/history-labs/perception.ts';
import { initial, settings, decode, range, tr } from '../src/lib/history-labs/core.ts';
import { stimulus, readWord, rate } from '../src/lib/history-labs/audio.ts';
import { chart, rows, csv, describe, reading, metrics } from '../src/lib/history-labs/view.ts';
import { studies } from '../src/data/history/archive.ts';

const close = (x, y, eps = 1e-9) => assert(Math.abs(x - y) <= eps, x + ' ≠ ' + y);
const sum = (y) => y.reduce((p, q) => p + q, 0);
const norm = (y) => Math.sqrt(sum(Array.from(y, (v) => v * v)) / y.length);
const bank = readFileSync('public/audio/speech-in-noise/mandarin.wav');
const word = readWord(bank.buffer.slice(bank.byteOffset, bank.byteOffset + bank.byteLength));
test('All Shepard pairs use the plotted six octaves strictly below Nyquist', () => {
  for (let root = 0; root < 12; root++) {
    for (let delta = 0; delta <= 12; delta++) {
      const weights = toneWeights(root + delta);
      const bins = labs[4].run([root, delta]).series;
      assert.equal(weights.length, 6);
      assert.equal(bins.filter((x) => x > 0).length, 6);
      for (const [i, [f, g]] of weights.entries()) {
        assert(f >= 110 && f < rate / 2);
        close(bins[12 * i + ((root + delta) % 12)], g);
        if (i) close(f / weights[i - 1][0], 2);
      }
    }
  }
});
test('Speech replacement boundaries match the half-open interval in the graph', () => {
  const [y] = stimulus(labs[6], [0, 120, 400], word);
  const from = 0.34 * rate,
    to = 0.46 * rate;
  assert(y[from - 1] && y[to]);
  assert.equal(y.slice(from, to).length, 1920);
  assert(y.slice(from, to).every((v) => v === 0));
});
test('Stereo test tones preserve the ILD increment and both swap signs', () => {
  for (const d of [-12, 0, 12]) {
    const [left, right] = stimulus(labs[19], [d, 1000, 2]);
    // 0.4 s rectangular RMS window inside each steady plateau, 400 cycles.
    for (const [i, t] of [0.1, 0.9].entries()) {
      const at = t * rate;
      const block = (x) => x.slice(at, at + 0.4 * rate);
      close(20 * Math.log10(norm(block(right)) / norm(block(left))), d + 2 * i, 1e-5);
    }
  }
});
const equations = [
  // Contrasts and invariants for individual models, independent of saved screen captures.
  (f) => {
    close(f(10, 50, 0).n[0], 50);
    close(f(10, 50, 1).n[2], 100);
    close(f(2, 50, 2).n[2], 50);
  },
  (f) => {
    close(f(0, 0, -12).n[0], 0);
    close(f(0, 180, -12).n[1], 10 ** (-12 / 20));
    close(f(1, 180, -12).n[0], 0);
  },
  (f) => {
    for (let i = 0; i < 16; i++) close(sum(f(i, 1, 3).y), 100);
    assert(f(0, 0, 3).n[0] > f(0, 1, 3).n[0]);
  },
  (f) => {
    close(f(80, 160).n[2], 1);
    close(f(640, 160).n[2], 4 ** 0.7);
  },
  (f) => {
    assert.deepEqual(f(5, 0).y, f(5, 12).y);
    close(f(3, 6).n[1], 6);
  },
  (f) => {
    close(f(1000, 0.5, 1).n[2], 1 / Math.E);
    close(f(1000, 0, 0).n[2], 0);
    close(f(2000, 1, 0).n[1] / f(2000, 1, 0).n[0], 2);
  },
  (f) => {
    const s = f(0, 100, 400),
      n = f(1, 100, 400);
    close(s.y.filter((x) => x === 0).length, 20);
    close(n.n[2], 0);
    close(s.n[1], n.n[1]);
  },
  (f) => {
    close(f(30, 0).n[1], 0);
    assert(f(20, 20).n[1] > f(0, 20).n[1]);
  },
  (f) => {
    close(f(0, 0, 50).y[75] - f(1, 0, 50).y[75], -0.5);
    assert.deepEqual(f(1, 1, 50).y, f(0, 0, 50).y);
  },
  (f) => {
    const x = f(1000, 0, 13);
    close(x.n[0], 130);
    close(x.y[107], 0.5);
    close(x.y[133], 0.5);
    assert(f(1000, 260, 13).n[1] < 5);
  },
  (f) => {
    close(f(0, 40).n[1], 20);
    close(f(1, 40).n[0], -f(-1, 40).n[0]);
    assert(f(1, 40).n[0] < 15);
  },
  (f) => {
    close(f(0, 12, 12).n[2], 0);
    close(f(1, 8, 6).n[2], 8);
    close(f(0, 8, 6).n[0], 8);
  },
  (f) => {
    for (let i = 0; i < 4; i++) {
      const p = f(i, 2);
      p.y.forEach((v, j) => close(v, f(i, 1).y[j] - f(i, 0).y[j]));
      assert(p.y.some((v) => v > 0.8));
    }
    assert(f(0, 2).n[2] > f(3, 2).n[2]);
  },
  (f) => {
    close(f(64, 500, 50).n[1], 1 / Math.sqrt(1 + (2 * Math.PI * 64 * 0.0025) ** 2));
    assert(f(4, 1500, 50).n[2] > f(4, 100, 50).n[2]);
  },
  (f) => {
    for (const n of [20, 100, 200]) {
      const p = f(n, 55, 75);
      close(sum(p.y), n);
      close(p.n[1], 0.55);
    }
  },
  (f) => {
    close(f(4, 0, 1).n[2], 1);
    assert(f(20, 0, 0).n[0] > f(4, 0, 0).n[0]);
    assert(f(20, 0, 1).n[1] < f(4, 0, 1).n[1]);
  },
  (f) => {
    close(f(300, 1800, 400).n[0], 300);
    close(f(300, 1800, 1700).n[0], 1800);
  },
  (f) => {
    close(f(3, 100, 8).n[0], 0);
    assert(f(3, 0, 8).n[0] > 0.1);
    close(f(3, 100, 8).y[3], 0.08);
  },
  (f) => {
    close(f(20, 400, 150).n[0], -396);
    close(f(-20, 400, 150).n[0], 396);
    close(f(20, 400, 150).y[30], 0);
  },
  (f) => {
    close(f(-12, 500, 2).n[0], f(12, 500, 2).n[0]);
    assert(f(12, 1000, 2).n[0] > f(0, 1000, 2).n[0]);
  },
  (f) => {
    close(f(2, 40, 50).n[0], 90);
    close(f(0, 40, 25).n[0], 60);
    assert(f(12, 40, 25).n[1] < 5);
  },
  (f) => {
    close(f(0, 5000).n[0], 350);
    close(f(0, 5000).n[1], 200);
    close(f(-50, 5000).n[0] + f(50, 5000).n[0], 700);
  },
  (f) => {
    close(f(0, 25, 40).n[0], 0);
    assert(f(100, 5, 40).n[0] > f(100, 245, 40).n[0]);
  },
  (f) => {
    close(f(-20, 75, 10).y[70], -15);
    assert(Math.abs(f(-20, 75, 10).y[0]) < 0.01);
  },
  (f) => {
    close(f(0, -4, 2).n[1], 0.7);
    close(f(0, -4, 2).n[1], f(1, 4, 2).n[1]);
  },
  (f) => {
    close(f(30, -30, 100).n[1], 21);
    close(f(30, -30, 0).n[1], -21);
    close(f(20, 20, 50).n[1], 20);
  },
  (f) => {
    for (const g of [0, 1]) close(sum(f(g, 1000, 1).n.slice(0, 2)), 100);
    assert(f(0, 1000, 1).n[1] > f(1, 1000, 1).n[1]);
  },
  (f) => {
    close(f(1, 100, 1000).n[1], 6000);
    close(f(3, 100, 1000).n[1] / f(3, 100, 1000).n[0], Math.cbrt(30));
    assert(f(3, 300, 1000).n[2] > f(3, 10, 1000).n[2]);
  },
  (f) => {
    assert(f(0, 210, 180).n[2] < 0);
    assert(f(2, 210, 180).n[2] > 0);
    assert.deepEqual(f(0, 80, -400).y, f(0, 320, 400).y);
  },
  (f) => {
    close(f(72, 0, 1).y[1], 1);
    close(sum(f(72, 0, 3).y), 1);
    assert(f(72, 0, 3).n[0] < 1);
    assert(f(72, 50, 1).n[1] < 1);
  },
  (f) => {
    close(f(90, 1, 5000).n[0], 520 / 343);
    close(f(0, 20, 5000).n[1], 0);
    close(f(30, 10, 5000).n[1], 10 * f(30, 1, 5000).n[1]);
  },
  (f) => {
    close(f(1, 100, 35).n[1], 0);
    close(f(2, 0, 35).n[1], 0);
    assert(f(1, 0, 35).n[1] < 0);
  },
  (f) => {
    close(f(0.25, 90).n[0], 20 * Math.log10(0.34 / 0.16));
    close(f(0.25, 0).n[0], 0);
    close(f(0.25, 70).n[0], -f(0.25, -70).n[0]);
  },
  (f) => {
    close(f(1, 0, 0).n[0], 0);
    close(f(0, 30, 0).n[0], f(0, 0, -30).n[0]);
    close(f(0, 30, 0).n[0], -f(1, 30, 0).n[0]);
  },
  (f) => {
    close(f(0, 1, 100).n[2], 8);
    close(f(0, 2, 100).n[2], 1);
    assert(f(1, 2, 100).n[2] > 1);
  },
  (f) => {
    close(f(10, 1, 1).n[2], f(10, 1, 2).n[2]);
    assert(Math.abs(f(10, 1, 1).n[2]) < 0.2);
    assert(f(100, 1, 1).n[2] < -0.9);
  },
];

test('One distinct laboratory for every study, in tour order', () => {
  assert.equal(equations.length, 36);
  assert.deepEqual(
    labs.map((x) => 'study-' + x.key),
    studies.map((x) => x.experiment.key),
  );
  assert.equal(labs.filter((x) => x.audio).length, 11);
  assert.throws(() => readWord(new ArrayBuffer(64)));
});
for (const [idx, m] of labs.entries()) {
  const av = initial(m, 'a'),
    bv = initial(m, 'b');
  const fn = (...v) => {
    const p = m.run(settings(m, v));
    return { y: p.series, n: p.measures.map((x) => x[1]) };
  };
  test(m.key + ' · quantitative contrast', () => equations[idx](fn));
  test(m.key + ' · control sweep, labels, access, comparison and export', () => {
    const a = m.run(av),
      b = m.run(bv);
    assert.notDeepEqual(a, b);
    for (const text of [
      m.task,
      m.rule,
      m.axis[0],
      m.axis[3],
      ...m.controls.flatMap((c) => [c.name, ...(c.options || [])]),
      ...b.measures.map((x) => x[0]),
    ]) {
      assert.equal(text.split('|').length, 2, text);
      assert(tr(text, 0) && tr(text, 1), text);
      assert(!/[\u3400-\u9fff]/u.test(tr(text, 1)), text);
    }
    for (const value of ['oops', '999,0', '', 'NaN', '-Infinity', '0,0,0,0'])
      assert.deepEqual(decode(m, value, 'b'), bv);
    assert.deepEqual(decode(m, av.join(','), 'b'), av);
    assert.throws(() =>
      settings(
        m,
        bv.map(() => NaN),
      ),
    );
    function check(v) {
      const p = m.run(settings(m, v));
      assert.equal(p.series.length, b.series.length);
      assert.equal(p.measures.length, b.measures.length);
      assert([...p.series, ...p.measures.map((x) => x[1])].every(Number.isFinite));
      if (p.mark !== undefined) assert(Number.isInteger(p.mark) && p.mark >= 0 && p.mark < p.series.length);
      return p;
    }
    for (const [j, c] of m.controls.entries()) {
      let effective = false;
      for (const base of [av, bv]) {
        const baseResult = JSON.stringify(m.run(base));
        for (const k of range(1 + Math.round((c.max - c.min) / c.step), (i) => i)) {
          const v = base.slice();
          v[j] = +(c.min + k * c.step).toFixed(6);
          if (JSON.stringify(check(v)) !== baseResult) effective = true;
        }
      }
      // A factor may matter only after another input is enabled.
      if (!effective) {
        const v = m.controls.map((c) => c.max);
        const p = v.slice();
        p[j] = c.min;
        effective = JSON.stringify(check(v)) !== JSON.stringify(check(p));
      }
      assert(effective, c.name);
    }
    for (let k = 0; k < 2 ** m.controls.length; k++) {
      const p = check(m.controls.map((c, j) => (k & (1 << j) ? c.max : c.min)));
      assert.doesNotMatch(chart(m, a, p, 0), /NaN|Infinity|undefined/);
    }
    assert.equal(rows(m, a, b).split('<tr>').length - 1, b.series.length);
    for (const l of [0, 1]) {
      assert.doesNotMatch(
        describe(m, bv, l) + metrics(a, b, l) + reading(m, a, b, 1) + csv(m, av, bv, l),
        /NaN|Infinity|undefined/,
      );
      assert(csv(m, av, bv, l).includes(m.key));
      assert(csv(m, av, bv, l).includes(l?'Not yet reviewed by subject experts':'暂未专业审核'));
    }
  });
  if (m.audio)
    test(m.key + ' · digital signal bounds, reproducibility, silence', () => {
      const signals = [av, bv, m.controls.map((c) => c.max), m.controls.map((c) => c.min)];
      for (const v of signals) {
        const channels = stimulus(m, v, word);
        assert.deepEqual(channels, stimulus(m, v, word));
        channels.forEach((x) => {
          assert(x.length >= rate * 0.1 && x.length <= 2 * rate);
          assert(x.every((v) => Math.abs(v) <= 0.140001));
          close(x[0], 0);
          close(x.at(-1), 0);
          assert(norm(x) > 0.00001);
        });
      }
      assert.notDeepEqual(stimulus(m, av, word), stimulus(m, bv, word));
      if (m.audio === 'speech') assert.throws(() => stimulus(m, av));
      if (idx === 1) {
        const [l, r] = stimulus(m, av);
        assert.deepEqual(l, r);
        const [x, y] = stimulus(m, bv);
        assert(norm(x.map((v, i) => v - y[i])) > 0.0001);
      }
      if (idx === 6)
        assert(
          stimulus(m, av, word)[0]
            .slice(5600, 7000)
            .every((x) => x === 0),
        );
    });
}
