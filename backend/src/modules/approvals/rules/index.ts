import { rulesFor } from './repository.ts';
import { noteAbout } from './wording.ts';

export { OPS } from './actions.ts';
export { add, remove } from './change.ts';
export { check, forKey } from './check.ts';
export { LEVELS } from './levels.ts';
export { offer } from './offer.ts';
export { oldCovers } from './oldChoices.ts';
export { moveOldInstructions } from './oldInstructions.ts';
export { parts } from './shell.ts';
export { sentence } from './wording.ts';

export const promptNote = (agentId: string) => noteAbout(rulesFor(agentId));
