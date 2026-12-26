import { now } from '../../../lib/store.ts';
import * as Mishaps from '../mishaps/index.ts';
import { allRoutines, hasBot, save, tellWindow } from '../repository.ts';
import { isRunning } from '../runs/able.ts';
import { runNow } from '../runs/run.ts';
import { isEventful, isOnce, MORNING, nextAfter, onceAt } from '../schedule.ts';
import type { Routine } from '../types.ts';

const MORNING_FROM_HOUR = 4;

function isTriedAgain(routine: Routine, time: number) {
  const { hold } = routine;
  if (!hold?.next || hold.next > time) return false;
  if (!(routine.isEnabled || routine.onceDone) || isRunning(routine)) return false;
  if (hold.mail) {
    hold.next = 0;
    return false;
  }
  return runNow(routine.id, hold.skip ? 'schedule' : 'retry', hold.extra || '') === undefined;
}

function runOnce(routine: Routine, time: number) {
  if (routine.onceDone || !(onceAt(routine.schedule)! <= time)) return;
  routine.onceDone = true;
  routine.isEnabled = false;
  if (runNow(routine.id, 'schedule')) {
    routine.onceDone = false;
    routine.isEnabled = true;
    return;
  }
  tellWindow(routine.agentId);
}

function isDue(schedule: string, since: number, time: number) {
  try {
    return nextAfter(schedule, new Date(since)) <= time;
  } catch {
    return false;
  }
}

function runRegular(routine: Routine, time: number) {
  routine.lastCheck ??= time;
  if (!isDue(routine.schedule, routine.lastCheck, time)) return;
  routine.lastCheck = time;
  if (!Mishaps.waits(routine.hold, time)) {
    runNow(routine.id, 'schedule');
    return;
  }
  routine.hold!.missed++;
  tellWindow(routine.agentId);
}

function check(routine: Routine, time: number) {
  const { schedule } = routine;
  if (isTriedAgain(routine, time) || !routine.isEnabled) return;
  if (schedule === MORNING || isEventful(schedule)) return;
  if (isOnce(schedule)) runOnce(routine, time);
  else runRegular(routine, time);
}

export function tick() {
  const time = now();
  for (const routine of allRoutines()) if (hasBot(routine.agentId)) check(routine, time);
  save();
}

export function wake() {
  const moment = new Date();
  if (moment.getHours() < MORNING_FROM_HOUR) return 0;
  const today = moment.toDateString();
  const isWaiting = ({ isEnabled, schedule, agentId, lastMorning }: Routine) =>
    isEnabled && schedule === MORNING && hasBot(agentId) && lastMorning !== today;
  let started = 0;
  for (const routine of allRoutines()) {
    if (!isWaiting(routine)) continue;
    routine.lastMorning = today;
    if (Mishaps.waits(routine.hold, now())) {
      routine.hold!.missed++;
      continue;
    }
    runNow(routine.id, 'schedule');
    started++;
  }
  save();
  return started;
}
