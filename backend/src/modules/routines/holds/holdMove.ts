import { now } from '../../../lib/store.ts';
import { look } from '../look.ts';
import { nameOfBot, routineWith, saveAndTell } from '../repository.ts';
import { runNow } from '../runs/run.ts';
import { nextAfter } from '../schedule.ts';
import type { Hold, Routine } from '../types.ts';
import { catchUpWords } from './catchingUp.ts';

const NINE_HOURS = 9 * 3600_000;
const SOONEST = 60_000;

function firstRunFromTomorrow(schedule: string) {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  const nineTomorrow = tomorrow.getTime() + NINE_HOURS;
  try {
    return nextAfter(schedule, tomorrow) || nineTomorrow;
  } catch {
    return nineTomorrow;
  }
}

function skipToday(hold: Hold, schedule: string) {
  const next = firstRunFromTomorrow(schedule);
  hold.was = hold.next;
  hold.skip = true;
  hold.next = next;
}

function carryOnToday(hold: Hold) {
  delete hold.skip;
  hold.next = Math.max(hold.was || 0, now() + SOONEST);
  delete hold.was;
}

function runHeld({ id, hold }: Routine, isSignedIn: boolean) {
  if (!hold) return runNow(id);
  return isSignedIn ? runNow(id, 'caught', catchUpWords(hold)) : runNow(id, 'retry', hold.extra || '');
}

function runOrExplain(routine: Routine, isSignedIn: boolean) {
  const answer = runHeld(routine, isSignedIn);
  if (answer === 'busy') throw new Error('It is already running.');
  if (answer !== 'skipped') return;
  const bot = nameOfBot(routine.agentId, 'This Bot');
  throw new Error(`${bot} cannot run right now: it is paused or out of usage.`);
}

export function holdMove(id: string, move: string) {
  const routine = routineWith(id);
  if (!routine) throw new Error('That routine is not there any more.');
  if (move === 'skip' && routine.hold) skipToday(routine.hold, routine.schedule);
  if (move === 'back' && routine.hold?.skip) carryOnToday(routine.hold);
  if (move === 'signed' || move === 'now') runOrExplain(routine, move === 'signed');
  saveAndTell(routine.agentId);
  return look(routine);
}
