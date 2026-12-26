import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparisons, comparisonIndex, comparisonFor } from '../src/lib/studio/listening-presets.ts';
import { examples, signal } from '../src/lib/daily-sounds.ts';
import { fs, initial, rms } from '../src/lib/studio/core.ts';
import { sounds } from '../src/lib/studio/sounds.ts';
import { complexTone, periodicity } from '../src/lib/listening-labs.ts';

const partials = mask => Array.from({ length: 8 }, (_, i) => i + 1).filter(n => mask & (1 << (n - 1)));
const render = (id, index) => sounds[id].run([...comparisons[id].choices[index].values], initial(id));

test('Only supported comparison names and labs can select an entry preset', () => {
  for (const [i,key] of [...'ABC'].entries()) assert.equal(comparisonIndex('?compare=' + key), i);
  for (const s of ['', '?compare=3', '?compare=AB', '?compare=constructor']) assert.equal(comparisonIndex(s), -1);
  for (const id of ['room','constructor','__proto__']) assert.equal(comparisonFor(id), undefined);
});

for (const [film, id] of [
  ['pitch-perception', 'missing-fundamental'], ['pure-and-complex-tones', 'beats'], ['timbre-perception', 'timbre'],
]) {
  test(id + ' reproduces both homepage signals in the steady interval', () => {
    const pair = examples.find(e => e.film === film);
    for (const [i, variant] of pair.variants.entries()) {
      const { values, name } = comparisons[id].choices[i];
      assert.equal(name, variant.name);
      const expected = signal(variant.tones);
      const actual = id === 'missing-fundamental'
        ? complexTone(values[0], partials(values[1])).channels[0]
        : Object.values(render(id, i).audio)[0][0];
      // Compare after the fades, allowing only one positive gain factor per playback.
      const samples = Array.from({length: fs / 2}, (_, k) => {
        const j = k + fs / 4;
        return typeof actual === 'function' ? actual(j / fs) : actual[j];
      });
      const gain = rms(samples) * Math.SQRT2;
      assert.ok(gain > 0);
      assert.ok(samples.every((v, k) => Math.abs(v / gain - expected((k + fs / 4) / fs)) < 1e-5));
    }
  });
}

test('Timbre presets preserve steady amplitude and separate attack from spectrum', () => {
  const [a, b, c] = [0, 1, 2].map(i => render('timbre', i));
  const [x, y, z] = [a, b, c].map(result => result.audio['合成音'][0]);
  assert.deepEqual(b.plots[0].series, c.plots[0].series);
  assert.deepEqual(y.slice(fs / 2), z.slice(fs / 2));
  assert.ok(rms(z.slice(0, fs / 10)) < rms(y.slice(0, fs / 10)) / 5);
  assert.ok(Math.abs(rms(x.slice(fs / 2, fs)) - rms(y.slice(fs / 2, fs))) < 1e-6);
  assert.equal(a.playbackGain, b.playbackGain);
  assert.equal(b.playbackGain, c.playbackGain);
  for (const result of [a, b, c]) assert.ok(result.audio['合成音'][0].every(v => Math.abs(v * result.playbackGain) <= .18));
});

test('Beat presets keep the low tone at 450 Hz and label the plotted audio segment', () => {
  const [a, b, c] = [0, 1, 2].map(i => render('beats', i));
  for (const [i, r] of [a, b, c].entries()) {
    assert.deepEqual(r.audio['单音'], a.audio['单音']);
    const envelope = r.plots[0].series['包络'];
    // At 6 Hz some troughs lie between two samples.
    const troughs = envelope.filter((v, j) => v < envelope[j - 1] && v <= envelope[j + 1]);
    assert.equal(troughs.length, 2 * (i + 1));
    assert.ok(troughs.every(v => v < .01));
    const plot = r.plots[1];
    const audio = r.audio['双音'][0];
    assert.ok(plot.series['波形'].every((v, j) => Math.abs(v - audio[plot.lo * fs / 1000 + j]) < 1e-6));
  }
  const same = sounds.beats.run([450, 0], initial('beats'));
  assert.ok(same.plots[0].series['包络'].every(x => x === 1));
  assert.doesNotMatch(same.note, /Infinity|NaN/);
});

test('Removing 600 Hz halves the period without changing the lowest line', () => {
  const [a,b,c] = comparisons['missing-fundamental'].choices.map(({values: [base,mask]}) => {
    const parts = partials(mask);
    return [parts[0] * base, 1000 / (base * periodicity(parts))];
  });
  assert.deepEqual([a,b,c], [[200,5],[400,5],[400,2.5]]);
});
