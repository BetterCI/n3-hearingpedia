import { fs, type AudioTrack } from '../lib/studio/core';

export function player() {
  let ctx: AudioContext | undefined;
  let token = 0;
  let session: { sources: AudioBufferSourceNode[]; volume: GainNode; start: number; done: (complete: boolean) => void } | undefined;
  function stop() {
    token++;
    if (!session || !ctx) return;
    const { volume, sources, done } = session;
    session = undefined;
    volume.gain.setTargetAtTime(0, ctx.currentTime, 0.003);
    for (const src of sources) src.stop(ctx.currentTime + 0.02);
    done(false);
  }
  async function play(track: AudioTrack, scale: number, onEnd: (complete: boolean) => void, spatial?: number[][], preGated = false) {
    stop();
    const ticket = token;
    const context = (ctx ??= new AudioContext());
    await context.resume();
    if (ticket !== token || document.hidden) return false;
    const volume = context.createGain();
    volume.connect(context.destination);
    const sources: AudioBufferSourceNode[] = [];
    const tracks = spatial ? track.map((t) => [t]) : [track];
    tracks.forEach((channels, i) => {
      const src = context.createBufferSource();
      const buf = context.createBuffer(channels.length, channels[0].length, fs);
      channels.forEach((channel, j) => buf.getChannelData(j).set(channel));
      src.buffer = buf;
      if (spatial) {
        const [x, y, z] = spatial[i];
        const pan = context.createPanner();
        pan.panningModel = 'HRTF';
        pan.rolloffFactor = 0;
        pan.positionX.value = x;
        pan.positionY.value = y;
        pan.positionZ.value = z;
        src.connect(pan).connect(volume);
      } else src.connect(volume);
      sources.push(src);
    });
    const t = context.currentTime + 0.012,
      end = t + track[0].length / fs;
    // Applying a second fade only to the outer intervals would change ABX duplicates.
    if (preGated) volume.gain.setValueAtTime(scale, t);
    else volume.gain
      .setValueAtTime(0, t)
      .linearRampToValueAtTime(scale, t + 0.004)
      .setValueAtTime(scale, end - 0.008)
      .linearRampToValueAtTime(0, end);
    session = { sources, volume, start: t, done: onEnd };
    sources[0].onended = () => {
      if (session?.sources === sources) {
        session = undefined;
        onEnd(true);
      }
    };
    sources.forEach((src) => src.start(t));
    return true;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  window.addEventListener('pagehide', stop);
  const elapsed = () => session && ctx ? Math.max(0, ctx.currentTime - session.start) : 0;
  return { play, stop, elapsed };
}

export async function decodeClip(bytes: ArrayBuffer, seconds: number) {
  const offline = new OfflineAudioContext(1, seconds * fs, fs);
  const audio = await offline.decodeAudioData(bytes);
  const x = new Float32Array(seconds * fs);
  for (let j = 0; j < audio.numberOfChannels; j++) {
    const plane = audio.getChannelData(j);
    for (let i = 0; i < Math.min(plane.length, x.length); i++) x[i] += plane[i] / audio.numberOfChannels;
  }
  return x;
}
