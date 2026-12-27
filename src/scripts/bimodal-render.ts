import { generate } from '../lib/bimodal-audio';
import { mandarinProcessor } from './mandarin-processor';

export function processor(url: string) {
  return mandarinProcessor(
    url,
    () => new Worker(new URL('./bimodal.worker.ts', import.meta.url), { type: 'module' }),
    generate,
  );
}
