import { refuseSites } from '../webRead/index.ts';
import * as Reminders from './reminders/index.ts';
import { expireLeftOpen } from './requests/index.ts';
import { moveOldInstructions } from './rules/index.ts';
import { isBlocked } from './tricks/index.ts';

export * as ActionFacts from './actionFacts.ts';
export * as Attention from './attention.ts';
export * as Forms from './forms.ts';
export * as HandOff from './handOff.ts';
export * as Questions from './questions.ts';
export * as Rules from './rules/index.ts';
export * as Secrets from './secrets.ts';
export * as Tricks from './tricks/index.ts';
export { Reminders };
export { decide, decideAndWake } from './decide.ts';
export { lookFreely, lookOnly, whileChecking } from './lookingOnly.ts';
export { modeOf, readOnly, runsEverything } from './modes.ts';
export { useFolders } from './ownFolders.ts';
export { reviewSettings as rules } from './repository.ts';
export { answered, askFirst, dropRule, expireFor, keepRule, resolve } from './requests/index.ts';
export { setTask, taskOf } from './tasks.ts';
export { givesSecretPath, touchesSecret } from './touchesSecret.ts';

moveOldInstructions();
refuseSites(isBlocked);
Reminders.startLooking();
Reminders.sendLeftOver();
expireLeftOpen();
