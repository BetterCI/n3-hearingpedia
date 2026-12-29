import { perception } from './perception.ts';
import { responses } from './responses.ts';
import { hearing } from './hearing.ts';
export const labs = [...perception, ...responses, ...hearing];
export function getLab(key: string) {
  const model = labs.find((m) => m.key === key);
  if (!model) throw Error('Missing simulation ' + key);
  return model;
}
