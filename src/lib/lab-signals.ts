// Fig. 3 in the auditory-filter article. Frequency offsets are measured from 1 kHz.
export function roex(offsetHz: number, p: number) {
  const z = p * Math.abs(offsetHz) / 1000;
  return (1 + z) * Math.exp(-z);
}

export function noiseFraction(halfWidth: number, p: number) {
  // Integral of (1+z) exp(-z) over both flanks, relative to no notch.
  // The common factor 2 * 1000 / p cancels. Outer edges stay at ±500 Hz.
  const tail = (hz: number) => {
    const z = p * hz / 1000;
    return (2 + z) * Math.exp(-z);
  };
  return (tail(halfWidth) - tail(500)) / (tail(0) - tail(500));
}

export function amplitude(t: number, rate: number, depth: number) {
  return 1 + depth * Math.cos(2 * Math.PI * rate * t);
}

// Unit carrier RMS correction for steady-state sinusoidal AM.
export function rmsScale(depth: number) {
  return 1 / Math.sqrt(1 + depth * depth / 2);
}

export function channelEdges(count: number) {
  return Array.from({length:count+1}, (_, i) => 200 * Math.pow(7000 / 200, i / count));
}

export function bandAt(edges: number[], hz: number) {
  const upper = edges.findIndex(edge => edge > hz);
  return upper < 0 ? edges.length - 2 : Math.max(0, upper - 1);
}
