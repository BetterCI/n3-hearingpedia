// Use the same spectrum for the trace and the brief mono listening example.
export const examples = [
  {
    film: 'pitch-perception', question: '去掉基频，音高会变吗？', window: 15,
    variants: [
      {name:'保留基频', tones:[[200,1],[400,1],[600,1],[800,1]]},
      {name:'去掉基频', tones:[[400,1],[600,1],[800,1]]},
    ]
  },
  {
    film: 'timbre-perception', question: '音高相同，音色也相同吗？', window: 15,
    variants: [
      {name:'纯音', tones:[[200,1]]},
      {name:'加入谐波', tones:[[200,1],[400,.75],[600,.45],[800,.3],[1000,.25]]},
    ]
  },
  {
    film: 'pure-and-complex-tones', question: '两个纯音，为什么会忽强忽弱？', window: 1000,
    variants: [
      {name:'相差 2 Hz', tones:[[450,1],[452,1]]},
      {name:'相差 4 Hz', tones:[[450,1],[454,1]]},
    ]
  }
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
