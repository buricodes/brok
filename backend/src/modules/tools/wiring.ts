import type { BotHooks } from './types.ts';

export const routineRuns = new Set<string>();

let given: Partial<BotHooks> = {};
export const setHooks = (hooks: Partial<BotHooks>) => {
  given = hooks;
};
export const hooks = () => given;
