import { processAudio, type Program } from '../lib/hearing-aid';
self.onmessage = (event: MessageEvent<{ source: Float32Array; settings: Program; revision: number }>) => {
  const { source, settings, revision } = event.data;
  try {
    const result = processAudio(source, settings);
    self.postMessage(
      { revision, result },
      { transfer: [result.output.buffer, result.before.buffer, result.after.buffer] },
    );
  } catch {
    self.postMessage({ revision, error: true });
  }
};
