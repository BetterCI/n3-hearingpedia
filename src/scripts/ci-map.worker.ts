import { synthesize, type Program } from '../lib/ci-map';
self.onmessage = (e: MessageEvent<{ x: Float32Array; maps: Program[] }>) => {
  try {
    const pair = e.data.maps.map((p) => synthesize(e.data.x, p));
    self.postMessage(
      { pair },
      { transfer: pair.flatMap((item) => [item.output.buffer, item.raster.buffer]) },
    );
  } catch {
    self.postMessage({ error: true });
  }
};
