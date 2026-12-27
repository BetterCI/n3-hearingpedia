import { fs } from '../lib/studio/core';
import { cues, direction, type Method } from '../lib/spatial-hearing';

export type Placement = { az: number; el: number; distance: number };
export type Input = { data: Float32Array; right?: Float32Array; method: Method | 'direct'; position: Placement };
export const place = (az: number, el = 0, distance = 1): Placement => ({ az, el, distance });

function connect(ctx: AudioContext, src: AudioBufferSourceNode, dest: AudioNode, input: Input) {
  const { method } = input;
  if (method === 'direct') {
    src.connect(dest);
    return () => {};
  }
  let first = true;
  function update(param: AudioParam, to: number) {
    if (first) param.value = to;
    else param.setTargetAtTime(to, ctx.currentTime, 0.018);
  }
  if (method === 'hrtf' || method === 'left' || method === 'right') {
    const pan = ctx.createPanner();
    pan.panningModel = 'HRTF';
    // Set distance gain explicitly so that all sources use the same 1 m reference.
    pan.rolloffFactor = 0;
    const gain = ctx.createGain();
    src.connect(gain).connect(pan);
    if (method === 'hrtf') pan.connect(dest);
    else {
      const ear = method === 'left' ? 0 : 1,
        split = ctx.createChannelSplitter(2),
        pair = ctx.createChannelMerger(2);
      pan.connect(split);
      split.connect(pair, ear, ear);
      pair.connect(dest);
    }
    return (p: Placement) => {
      const [x, y, z] = direction(p.az, p.el);
      update(pan.positionX, x);
      update(pan.positionY, y);
      update(pan.positionZ, z);
      update(gain.gain, 1 / p.distance);
      first = false;
    };
  }
  const merger = ctx.createChannelMerger(2);
  merger.connect(dest);
  const paths = [0, 1].map((i) => {
    const delay = ctx.createDelay(0.01),
      gain = ctx.createGain();
    src.connect(delay).connect(gain).connect(merger, 0, i);
    return { delay, gain };
  });
  return (p: Placement) => {
    const { channels } = cues(p.az, method);
    channels.forEach((ear, i) => {
      update(paths[i].delay.delayTime, 0.002 + ear.delay);
      update(paths[i].gain.gain, (Math.SQRT2 * ear.gain) / p.distance);
    });
    first = false;
  };
}

// The same graph drives blind and visible playback. No raw samples leave the browser.
export function spatialPlayer() {
  let context: AudioContext | undefined,
    generation = 0;
  let session:
    | {
        sources: AudioBufferSourceNode[];
        volume: GainNode;
        moves: ((p: Placement) => void)[];
        started: number;
        done: (ok: boolean) => void;
      }
    | undefined;
  function stop(completed = false) {
    generation++;
    const active = session;
    session = undefined;
    if (!active || !context) return;
    const now = context.currentTime;
    active.volume.gain.cancelScheduledValues(now);
    active.volume.gain.setTargetAtTime(0, now, 0.004);
    active.sources.forEach((node) => {
      node.onended = null;
      if (!completed) node.stop(now + 0.025);
    });
    active.done(completed);
  }
  async function play(inputs: Input[], loop: boolean, done: (ok: boolean) => void) {
    stop();
    const ticket = generation;
    const ctx = (context ??= new AudioContext());
    await ctx.resume();
    if (ticket !== generation) return;
    if (document.hidden) {
      done(false);
      return;
    }
    const volume = ctx.createGain();
    volume.connect(ctx.destination);
    const sources: AudioBufferSourceNode[] = [];
    const moves = inputs.map((input) => {
      const source = ctx.createBufferSource();
      const data = input.data,
        buffer = ctx.createBuffer(input.right ? 2 : 1, data.length, fs);
      buffer.getChannelData(0).set(data);
      if (input.right) buffer.getChannelData(1).set(input.right);
      source.buffer = buffer;
      source.loop = loop;
      sources.push(source);
      const move = connect(ctx, source, volume, input);
      move(input.position);
      return move;
    });
    const started = ctx.currentTime + 0.035;
    volume.gain.setValueAtTime(0, started).linearRampToValueAtTime(0.85, started + 0.008);
    session = { sources, moves, volume, started, done };
    sources[0].onended = () => {
      if (ticket === generation) stop(true);
    };
    for (const src of sources) {
      src.start(started);
      if (loop) src.stop(started + src.buffer!.duration * 5);
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  window.addEventListener('pagehide', () => stop());
  return {
    play,
    stop: () => stop(),
    move: (index: number, p: Placement) => session?.moves[index]?.(p),
    elapsed: () => (session && context ? Math.max(0, context.currentTime - session.started) : 0),
  };
}
