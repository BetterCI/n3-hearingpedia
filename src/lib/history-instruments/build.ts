import { makeRig } from './kit.ts';
import { acoustics } from './acoustics.ts';
import { equipment } from './equipment.ts';
import type { Model } from './models.ts';
export function createRig(m: Model) {
  const r = makeRig(m);
  if (m.key.startsWith('k-')) acoustics(r);
  else equipment(r);
  r.update(m.start, 0, 0);
  return r;
}
