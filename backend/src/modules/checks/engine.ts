import type { ChecksEngine } from './types.ts';

let engine: ChecksEngine | null = null;

export const use = (given: ChecksEngine) => {
  engine = given;
};
export function currentEngine() {
  if (!engine) throw new Error('Checks have no engine yet');
  return engine;
}
