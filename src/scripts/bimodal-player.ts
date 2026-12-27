import { fs } from '../lib/studio/core';
import { keys, routes, type Scene, type Key } from '../lib/bimodal-audio';
import type { Path } from '../lib/bimodal-ci';

export function monitor(onTick: (fraction: number, playing: boolean) => void) {
  let ctx: AudioContext | undefined,
    frame = 0,
    version = 0;
  let active: { src: AudioBufferSourceNode; volume: GainNode; key: Key }[] = [];
  let selected: Path = 'bimodal';
  const selectedGain = (key: Key) => (routes[selected].some((name) => name === key) ? 1 : 0);
  function choose(path: Path) {
    selected = path;
    if (ctx)
      for (const item of active) item.volume.gain.setTargetAtTime(selectedGain(item.key), ctx.currentTime, 0.008);
  }
  function stop() {
    version++;
    cancelAnimationFrame(frame);
    if (ctx)
      for (const { src, volume } of active) {
        volume.gain.setTargetAtTime(0, ctx.currentTime, 0.003);
        src.stop(ctx.currentTime + 0.02);
      }
    active = [];
    onTick(0, false);
  }
  async function play(scene: Scene, path: Path) {
    stop();
    choose(path);
    const id = version;
    const ac = (ctx ??= new AudioContext());
    await ac.resume();
    if (id !== version || document.hidden) return;
    const merger = ac.createChannelMerger(2);
    merger.connect(ac.destination);
    active = keys.map((key) => {
      const x = scene.tracks[key],
        src = ac.createBufferSource(),
        volume = ac.createGain();
      src.buffer = ac.createBuffer(1, x.length, fs);
      src.buffer.getChannelData(0).set(x);
      volume.gain.value = selectedGain(key);
      src.connect(volume).connect(merger, 0, key.endsWith('L') ? 0 : 1);
      return { key, src, volume };
    });
    const start = ac.currentTime + 0.018,
      duration = scene.tracks.ciL.length / fs;
    active[0].src.onended = () => {
      merger.disconnect();
      if (id !== version) return;
      active = [];
      stop();
    };
    for (const item of active) item.src.start(start);
    function tick() {
      if (id !== version) return;
      onTick(Math.min(1, Math.max(0, (ac.currentTime - start) / duration)), true);
      frame = requestAnimationFrame(tick);
    }
    tick();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  window.addEventListener('pagehide', stop);
  return { play, choose, stop };
}
