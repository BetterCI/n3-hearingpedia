import { compare } from './models.ts';
self.onmessage = ({ data }) => {
  try {
    const results = compare(data.p, data.media);
    self.postMessage(
      { id: data.id, results },
      { transfer: results.flatMap((r) => r.ears.map((x) => x.buffer as ArrayBuffer)) },
    );
  } catch {
    self.postMessage({ id: data.id, error: true });
  }
};
