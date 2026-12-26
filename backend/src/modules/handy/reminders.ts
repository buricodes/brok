import type { Reminder } from '../../../../shared/handyCards.ts';
import * as Routines from '../routines/index.ts';

export function changeReminder(agentId: string, reminder: Reminder, isWanted: boolean): Reminder {
  const { at, text, routine } = reminder;
  if (routine) Routines.remove(routine);
  if (!isWanted) return { at, text };
  if (new Date(at).getTime() <= Date.now()) throw new Error('That time is already over.');
  const { id } = Routines.create(agentId, {
    name: `Reminder: ${text.slice(0, 50)}`,
    prompt: text,
    reminder: text,
    schedule: `@once ${at}`,
  });
  return { at, text, routine: id };
}
