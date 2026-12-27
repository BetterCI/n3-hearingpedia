import { bankLength, checkBank } from '../lib/speech-in-noise-audio';
import { fs } from '../lib/studio/core';
import { decodeClip } from './studio-audio';

// Keep audio processing off the interaction thread. Only the most recent
// preview can be installed, even when a slider is moved during playback.
export function mandarinProcessor<Token, Settings extends object, Scene>(
  url: string,
  createWorker: () => Worker,
  generate: (bank: Float32Array, token: Token, p: Settings, plots: boolean) => Scene,
) {
  let worker: Worker | undefined,
    bank: Float32Array | undefined,
    serial = 0,
    timer = 0;
  let pending: { finish: (s: Scene) => void; fallback: () => void } | undefined;
  let local = false;
  function cancel() {
    serial++;
    clearTimeout(timer);
    pending = undefined;
  }
  function render(token: Token, p: Settings, plots: boolean, done: (s: Scene) => void, fail: () => void) {
    cancel();
    const id = serial;
    const settings = { ...p };
    async function start() {
      try {
        if (!bank) {
          const r = await fetch(url);
          if (!r.ok) throw Error();
          const samples = checkBank(await decodeClip(await r.arrayBuffer(), bankLength / fs));
          if (id !== serial) return;
          bank = samples;
        }
        const finish = (scene: Scene) => {
          if (id === serial) {
            pending = undefined;
            done(scene);
          }
        };
        function fallback() {
          if (id !== serial) return;
          worker?.terminate();
          worker = undefined;
          local = true;
          try {
            finish(generate(bank!, token, settings, plots));
          } catch {
            fail();
          }
        }
        if (local) return fallback();
        pending = { finish, fallback };
        const first = !worker;
        try {
          if (!worker) {
            worker = createWorker();
            worker.onmessage = ({ data }) => {
              if (data.id !== serial) return;
              if (data.error) pending?.fallback();
              else pending?.finish(data.scene);
            };
            worker.onerror = (e) => {
              e.preventDefault();
              worker?.terminate();
              worker = undefined;
              pending?.fallback();
            };
          }
          worker.postMessage({ id, token, settings, plots, bank: first ? bank : undefined });
        } catch {
          fallback();
        }
      } catch {
        if (id === serial) fail();
      }
    }
    timer = window.setTimeout(() => void start(), plots ? 85 : 0);
  }
  return { render, cancel };
}
