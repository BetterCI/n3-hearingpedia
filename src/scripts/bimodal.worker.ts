import { generate } from '../lib/bimodal-audio';
import type { Settings, Token } from '../lib/bimodal-ci';
let bank: Float32Array;
self.onmessage = (
  e: MessageEvent<{ id: number; bank?: Float32Array; token: Token; settings: Settings; plots: boolean }>,
) => {
  const { id, token, settings, plots } = e.data;
  if (e.data.bank) bank = e.data.bank;
  try {
    const scene = generate(bank, token, settings, plots);
    const buffers = [...Object.values(scene.tracks), ...Object.values(scene.images ?? {})].map((v) => v.buffer);
    self.postMessage({ id, scene }, { transfer: buffers });
  } catch {
    self.postMessage({ id, error: true });
  }
};
