// Short, non-musical test signals. Times in seconds, with separate ramps at note boundaries.
export type Stimulus = {
  period: number;
  seconds: number;
  channels: ((t: number) => number)[];
};

const sine = (f: number, t: number) => Math.sin(2*Math.PI*f*t);
function gate(t: number, len: number) {
  const ramp = Math.min(t,len-t)/.008;
  return ramp <= 0 ? 0 : ramp >= 1 ? 1 : .5-.5*Math.cos(Math.PI*ramp);
}

// Positive ITD = right ear delayed. Positive ILD = left ear stronger.
export function ears(itd: number, ild: number) {
  const ratio = 10**(ild/20);
  const scale = 1/Math.hypot(1,ratio);
  return [
    {gain:ratio*scale, delay:Math.max(0,-itd)*1e-6},
    {gain:scale, delay:Math.max(0,itd)*1e-6},
  ];
}

export function binaural(itd: number, ild: number, frequency: number): Stimulus {
  return {
    period:.8,seconds:4,
    channels:ears(itd,ild).map(({gain,delay})=>t=>{
      const s = t-delay;
      return .1*gain*sine(frequency,s)*gate(s,.64);
    })
  };
}

export function periodicity(numbers: number[]) {
  const gcd = (a:number,b:number):number => b===0 ? a : gcd(b,a%b);
  return numbers.reduce(gcd);
}

export function complexTone(f0: number, harmonics: number[]): Stimulus {
  const level = .065/Math.sqrt(harmonics.length);
  return {period:1,seconds:4,channels:[t=>{
    let sum=0;
    for(const k of harmonics) sum+=sine(f0*k,t);
    return level*gate(t,.88)*sum;
  }]};
}

export function streaming(gap: number, onsetMs: number) {
  const a=400, b=a*2**(gap/12);
  const step=onsetMs/1000, period=4*step, toneLength=.065;
  const rounds=Math.floor(10/period);
  const signal: Stimulus = {period,seconds:rounds*period,channels:[t=>{
    const index=Math.floor(t/step);
    if(index>=3) return 0;
    const local=t-index*step;
    return .07*gate(local,toneLength)*sine(index===1 ? b : a,local);
  }]};
  return {a,b,step,rounds,toneLength,signal};
}
