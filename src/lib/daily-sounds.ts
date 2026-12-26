import { comparisons, harmonicWeight } from './studio/listening-presets.ts';

function pair(id: keyof typeof comparisons, tonesFor: (values: number[]) => number[][]) {
  return comparisons[id].choices.slice(0, 2).map(({ name, values }) => ({ name, tones: tonesFor(values) }));
}

// Generate the preview spectrum from the same parameters as its lab preset.
export const examples = [
  {
    film: 'pitch-perception', topic: '音高', question: '去掉基频，音高会变吗？', window: 15,
    insight: 'B 去掉了 200 Hz，剩下的三个分量仍每 5 毫秒一起重复一次。试着分别比较声音的高低和音色。',
    variants: pair('missing-fundamental', ([base, mask]) =>
      Array.from({length: 8}, (_, i) => i).filter(i => mask & (1 << i)).map(i => [base * (i + 1), 1])),
  },
  {
    film: 'timbre-perception', topic: '音色', question: '音高相同，音色也相同吗？', window: 15,
    insight: 'A 只有 200 Hz。B 保留它，再叠加四个高次谐波。两条波形都每 5 毫秒重复一次，形状却不同。',
    variants: pair('timbre', ([base, slope, , , count]) =>
      Array.from({length: count}, (_, i) => [base * (i + 1), harmonicWeight(i + 1, slope)])),
  },
  {
    film: 'pure-and-complex-tones', topic: '拍频', question: '两个纯音，为什么会忽强忽弱？', window: 1000,
    insight: '固定一个音在 450 Hz，把另一个从 452 调到 454 Hz。相邻两次最强之间的时间从半秒缩短到四分之一秒。',
    variants: pair('beats', ([center, gap]) => [[center - gap / 2, 1], [center + gap / 2, 1]]),
  },
];
export function signal(tones:number[][]) {
  const scale = 1 / Math.hypot(...tones.map(([,a])=>a));
  return (t:number) => scale*tones.reduce((sum,[f,a])=>sum+a*Math.sin(2*Math.PI*f*t),0);
}
export function trace(tones:number[][], milliseconds:number) {
  // For beats draw the amplitude envelope, avoiding undersampling of the carrier.
  const wave=signal(tones);
  const envelope=(t:number)=>Math.SQRT2*Math.abs(Math.cos(Math.PI*(tones[1][0]-tones[0][0])*t));
  const path=(sign:number)=>Array.from({length:401},(_,i)=>{
    const t=i/400*milliseconds/1000;
    const y=milliseconds===1000?sign*envelope(t):wave(t);
    return (i?'L':'M')+i+' '+(36-17*y).toFixed(1);
  }).join('');
  return path(1)+(milliseconds===1000?path(-1):'');
}
