import type { Spec } from './core.ts';
import { sounds } from './sounds.ts';
import { physiology } from './physiology.ts';
import { devices } from './devices.ts';
import { methods } from './methods.ts';
import { space } from './space.ts';
import { processing } from './processing.ts';
import { phonetics } from './phonetics.ts';

export const models: Record<string, Spec> = {
  ...sounds,
  ...physiology,
  ...devices,
  ...methods,
  ...space,
  ...processing,
  ...phonetics,
};
