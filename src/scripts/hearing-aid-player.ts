import { fs, clamp } from '../lib/studio/core';
import { monitorGains, type PlaybackPair } from '../lib/hearing-aid';

// Two synchronous stems let the listener switch without losing a syllable.
export function createPlayer(paint: (seconds: number, playing: boolean) => void) {
  let context: AudioContext | undefined,
    sequence = 0,
    animation = 0;
  let side = 1,
    repeat = false,
    match = true,
    elapsed = 0;
  let clip: Float32Array | undefined, analysis: PlaybackPair | undefined;
  let session: { stems: AudioBufferSourceNode[]; faders: GainNode[]; start: number } | undefined;
  const duration = () => (clip?.length ?? 0) / fs;
  function time() {
    if (!session || !context) return elapsed;
    // During the scheduled lead-in, keep the cursor at the requested seek point.
    const pos = Math.max(elapsed, context.currentTime - session.start);
    return repeat ? pos % duration() : Math.min(duration(), pos);
  }
  function mix() {
    if (!session || !context || !analysis) return;
    const levels = monitorGains(analysis, match);
    const now = context.currentTime;
    session.faders.forEach((f, i) => {
      f.gain.setTargetAtTime(i === side ? levels[i] : 0, now, 0.004);
    });
  }
  function update() {
    paint(time(), !!session);
    if (session) animation = requestAnimationFrame(update);
  }
  function pause(reset = false) {
    sequence++;
    elapsed = reset ? 0 : time();
    if (session && context) {
      const old = session;
      session = undefined;
      const t = context.currentTime;
      old.faders.forEach((f) => f.gain.setTargetAtTime(0, t, 0.003));
      old.stems.forEach((src) => src.stop(t + 0.02));
    }
    cancelAnimationFrame(animation);
    paint(elapsed, false);
  }
  async function play() {
    if (!clip || !analysis || session || document.hidden) return;
    const ticket = ++sequence;
    const ctx = (context ??= new AudioContext());
    await ctx.resume();
    if (ticket !== sequence || document.hidden) return;
    if (elapsed >= duration() - 0.002) elapsed = 0;
    const faders = [ctx.createGain(), ctx.createGain()];
    const stems = [clip, analysis.output].map((signal, i) => {
      const source = ctx.createBufferSource();
      const buffer = ctx.createBuffer(1, signal.length, fs);
      buffer.getChannelData(0).set(signal);
      source.buffer = buffer;
      source.loop = repeat;
      faders[i].gain.value = 0;
      source.connect(faders[i]).connect(ctx.destination);
      return source;
    });
    const onset = ctx.currentTime + 0.006;
    session = { stems, faders, start: onset - elapsed };
    stems[0].onended = () => {
      if (session?.stems !== stems) return;
      session = undefined;
      elapsed = duration();
      cancelAnimationFrame(animation);
      paint(elapsed, false);
    };
    mix();
    stems.forEach((src) => src.start(onset, elapsed));
    update();
  }
  async function seek(seconds: number) {
    const active = !!session;
    pause();
    elapsed = clamp(seconds, 0, duration());
    paint(elapsed, false);
    if (active) await play();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('pagehide', () => pause());
  return {
    play,
    pause,
    seek,
    time,
    playing: () => !!session,
    set(source: Float32Array, a: PlaybackPair) {
      pause(source !== clip);
      clip = source;
      analysis = a;
      paint(elapsed, false);
    },
    choose(index: number) {
      side = index;
      mix();
    },
    match(checked: boolean) {
      match = checked;
      mix();
    },
    async loop(checked: boolean) {
      const active = !!session;
      pause();
      repeat = checked;
      if (active) await play();
    },
  };
}
