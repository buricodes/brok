import { now } from '../../../lib/store.ts';
import { addNotice, nameOfBot } from '../repository.ts';
import type { Routine } from '../types.ts';
import { tellPaused } from './telling.ts';

const FAILS_TO_GIVE_UP = 3;
const LEAST_TIME_TO_GIVE_UP = 12 * 60 * 60_000;
const MOMENT: Intl.DateTimeFormatOptions = { weekday: 'short', hour: '2-digit', minute: '2-digit' };

export function giveUp(routine: Routine) {
  const streak = (routine.failStreak ??= { since: now(), count: 0 });
  streak.count++;
  if (streak.count < FAILS_TO_GIVE_UP || now() - streak.since < LEAST_TIME_TO_GIVE_UP) return false;
  delete routine.failStreak;
  routine.isEnabled = false;
  const bot = nameOfBot(routine.agentId, 'A Bot');
  const since = new Date(streak.since).toLocaleString('en-GB', MOMENT);
  const message = `${bot} paused “${routine.name}” after it failed ${streak.count} times in a row since ${since}. Turn it back on in Routines once it is fixed.`;
  addNotice(routine.agentId, message);
  tellPaused(routine, message);
  return true;
}
