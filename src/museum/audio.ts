import { fs, type Pair } from './sound';
let context: AudioContext | undefined;
let active: { source: AudioBufferSourceNode; gain: GainNode } | undefined;
let raf = 0,
  serial = 0;
const meters = document.querySelectorAll<HTMLProgressElement>('dialog .meter, .instrument .meter, #trial .meter');
const stops = document.querySelectorAll<HTMLButtonElement>('.halt');
const level = document.querySelector<HTMLInputElement>('#level')!;
let lastEnd: (() => void) | undefined;
export function volume() {
  const t = context?.currentTime ?? 0;
  active?.gain.gain.setTargetAtTime(+level.value / 100, t, 0.012);
}
export function stop() {
  serial++;
  cancelAnimationFrame(raf);
  if (active && context) {
    const { source, gain } = active,
      t = context.currentTime;
    source.onended = null;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(0, t, 0.004);
    source.stop(t + 0.03);
    active = undefined;
  }
  stops.forEach((b) => (b.disabled = true));
  meters.forEach((p) => (p.value = 0));
  const end = lastEnd;
  lastEnd = undefined;
  end?.();
}
export async function play(
  prepare: () => Promise<Pair>,
  tick: (time: number, duration: number, sampleRate: number) => void,
  finish: (complete: boolean) => void,
) {
  stop();
  const mine = serial;
  lastEnd = () => finish(false);
  stops.forEach((b) => (b.disabled = false));
  try {
    context ??= new AudioContext({ latencyHint: 'interactive' });
    await context.resume();
    if (serial !== mine) return;
    const [l, r] = await prepare();
    if (serial !== mine) return;
    const ctx = context;
    const buffer = ctx.createBuffer(2, l.length, fs);
    buffer.getChannelData(0).set(l);
    buffer.getChannelData(1).set(r);
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    gain.channelCountMode = 'explicit';
    gain.channelCount = 2;
    gain.channelInterpretation = 'discrete';
    gain.gain.value = +level.value / 100;
    source.buffer = buffer;
    source.connect(gain).connect(ctx.destination);
    active = { source, gain };
    const start = ctx.currentTime + 0.055;
    function draw() {
      if (mine !== serial) return;
      const stamp = ctx.getOutputTimestamp?.();
      // At startup Chromium may return positive audio time paired with a zero
      // performance timestamp. Never count time spent on the page as playback.
      const clock = ctx.currentTime;
      const now =
        stamp?.contextTime && stamp.performanceTime
          ? Math.min(clock, stamp.contextTime + (performance.now() - stamp.performanceTime) / 1000)
          : clock - (ctx.outputLatency || 0);
      const t = Math.min(buffer.duration, Math.max(0, now - start));
      meters.forEach((p) => (p.value = t / buffer.duration));
      tick(t, buffer.duration, ctx.sampleRate);
      if (t < buffer.duration && ctx.currentTime - start < buffer.duration + 1)
        raf = requestAnimationFrame(draw);
      else {
        lastEnd = undefined;
        active = undefined;
        stops.forEach((b) => (b.disabled = true));
        finish(true);
      }
    }
    source.start(start);
    draw();
  } catch (err) {
    if (mine === serial) {
      stop();
      throw err;
    }
  }
}
stops.forEach((b) => (b.onclick = stop));
window.addEventListener('pagehide', stop);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') stop();
});
