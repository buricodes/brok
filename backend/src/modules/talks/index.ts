import type { TalkNews } from '../../../shared/talks.ts';
import { TalkVoice } from '../voice/index.ts';
import * as Lookups from './lookups.ts';
import { start } from './talks.ts';

export { ended, forget } from './talks.ts';
export { TOOLS } from './tools.ts';

start();

export const notchState = (): TalkNews => ({
  language: TalkVoice.language(),
  changed: TalkVoice.justChanged(),
  lookups: Lookups.running().map(({ id, title, step }) => ({ id, title, step })),
  found: Lookups.things().map(({ name, picture }) => ({ name, picture })),
});
