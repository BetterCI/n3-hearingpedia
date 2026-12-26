// Same ranking, mapping and tightly packed slots as public/code/ci-coding/teaching_encoder.py.
export const ciRate = 800, ciSlotUs = 58, ciChannels = 8, ciWindow = 96;

export function ciRound(values: Float32Array, n: number) {
  if (values.length !== ciChannels || !Number.isInteger(n) || n < 1 || n > ciChannels)
    throw new RangeError('Expected N of 8 channels');
  const ranked = Array.from(values, (_,i) => i).sort((a,b) => values[b] - values[a] || a-b);
  const selected = ranked.slice(0,n);
  const events = [...selected].sort((a,b) => a-b).map((ch,slot) => {
    const db = 20*Math.log10(Math.max(values[ch]/.25,1e-12));
    const u = Math.min(1,Math.max(0,(db+50)/50));
    return {ch, startUs: slot*ciSlotUs, amplitude: Math.log1p(20*u)/Math.log1p(20)};
  });
  return { selected, events };
}

// Single-knee model from the WDRC article. Analytic solution on each constant step.
export function compression(t: number, ratio: number, attack: number, release: number) {
  const reduction = 30*(1-1/ratio);
  const loud = t>=200 && t<600;
  const level = loud ? 80 : 50;
  const gain = 30 - reduction * (1-Math.exp(-Math.min(400,Math.max(0,t-200))/attack))
    * Math.exp(-Math.max(0,t-600)/release);
  return {level, gain, output:level+gain, target:level+30-(loud ? reduction : 0)};
}

export const sampleRate = 8000;
export function foldedFrequency(hz: number) {
  const f = hz % sampleRate;
  return Math.min(f,sampleRate-f);
}

// Real cosine input, periodic Hann or rectangular window, one-sided peak amplitude.
export function spectrum(frequencies: number[], size: number, padding: number, hann: boolean) {
  const n = size*padding;
  if (n<2 || (n & (n-1))) throw new RangeError('FFT size must be a power of two');
  const re = new Float64Array(n), im = new Float64Array(n);
  let sum = 0;
  for (let i=0; i<size; i++) {
    const window = hann ? .5-.5*Math.cos(2*Math.PI*i/size) : 1;
    sum += window;
    for (const f of frequencies) re[i] += window*Math.cos(2*Math.PI*f*i/sampleRate);
  }
  // Bit-reversed input, followed by radix-2 butterfly stages.
  for (let i=1,j=0; i<n; i++) {
    let bit = n>>1;
    while (j & bit) { j ^= bit; bit >>= 1; }
    j ^= bit;
    if (i<j) [re[i],re[j]] = [re[j],re[i]];
  }
  for (let len=2; len<=n; len*=2) {
    for (let k=0; k<len/2; k++) {
      const c = Math.cos(-2*Math.PI*k/len), s = Math.sin(-2*Math.PI*k/len);
      for (let a=k; a<n; a+=len) {
        const b = a+len/2;
        const r = re[b]*c-im[b]*s, v = re[b]*s+im[b]*c;
        re[b] = re[a]-r; im[b] = im[a]-v;
        re[a] += r; im[a] += v;
      }
    }
  }
  return Array.from({length:n/2+1},(_,i) =>
    Math.hypot(re[i],im[i])*(i===0 || i===n/2 ? 1 : 2)/sum);
}
