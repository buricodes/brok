import type { Reminder } from '../../../../shared/handyCards.ts';
import * as Routines from '../routines/index.ts';

const promptFor = (text: string) =>
  `The user pressed a button to be reminded of this now. Call notify_user with priority true and exactly these words, then stop: ${JSON.stringify(text)}`;

export function changeReminder(agentId: string, reminder: Reminder, isWanted: boolean): Reminder {
  const { at, text, routine } = reminder;
  if (routine) Routines.remove(routine);
  if (!isWanted) return { at, text };
  if (new Date(at).getTime() <= Date.now()) throw new Error('That time is already over.');
  const { id } = Routines.create(agentId, {
    name: `Reminder: ${text.slice(0, 50)}`,
    prompt: promptFor(text),
    schedule: `@once ${at}`,
  });
  return { at, text, routine: id };
}
