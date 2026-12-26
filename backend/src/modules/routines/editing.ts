import { now, rid } from '../../lib/store.ts';
import * as Conditions from './conditions.ts';
import { forgetScript } from './lighter/repository.ts';
import { dropRoutine, putRoutine, routineWith, save, saveAndTell, tellWindow } from './repository.ts';
import { describe, isEmail, isEventful, isOnce, valid, WEBHOOK } from './schedule.ts';
import type { Condition, NewRoutine, Routine, RoutineChange } from './types.ts';
import { giveNewKey } from './webLink.ts';

function conditionFor(schedule: string, given: unknown): Condition | null {
  const condition = Conditions.clean(given);
  if (!condition) return null;
  if (!isEventful(schedule))
    throw new Error('Only a routine that starts by email or web link can have a condition.');
  if (schedule !== WEBHOOK) return condition;
  if (!condition.about) throw new Error('A web link routine can only look for words in what was sent.');
  return { about: condition.about };
}

function checkSchedule(schedule: string) {
  if (!valid(schedule)) throw new Error(`Invalid schedule: ${schedule}`);
}

export function create(agentId: string, given: NewRoutine): Routine {
  const { name, prompt, schedule, description } = given;
  checkSchedule(schedule);
  const when = conditionFor(schedule, given.when);
  const routine: Routine = {
    id: rid('rt_'),
    agentId,
    name,
    prompt,
    schedule,
    triggerDescription: description || describe(schedule),
    isEnabled: true,
    createdAt: now(),
    lastCheck: now(),
    runs: [],
    ...(given.reminder ? { reminder: given.reminder } : {}),
    ...(when ? { when } : {}),
    ...(isEmail(schedule) ? { lastMailAt: now() } : {}),
  };
  putRoutine(routine);
  if (schedule === WEBHOOK) giveNewKey(routine);
  saveAndTell(agentId);
  return routine;
}

function changeCondition(routine: Routine, schedule: string, given: unknown) {
  const condition = conditionFor(schedule, given);
  if (condition) routine.when = condition;
  else delete routine.when;
}

function startAfresh(routine: Routine, { isEnabled, schedule }: RoutineChange) {
  const isMoved = !!schedule && schedule !== routine.schedule;
  const isSwitched = isEnabled !== undefined && isEnabled !== routine.isEnabled;
  if (isSwitched || isMoved) delete routine.hold;
  if ((isEnabled && !routine.isEnabled) || isMoved) routine.lastCheck = now();
}

function followSchedule(routine: Routine, schedule: string, description?: string) {
  if (!description) routine.triggerDescription = describe(routine.schedule);
  if (isEmail(schedule)) routine.lastMailAt = now();
  if (isOnce(schedule)) delete routine.onceDone;
}

export function update(id: string, patch: RoutineChange): Routine {
  const routine = routineWith(id);
  if (!routine) throw new Error('No such routine');
  const { schedule, when, description } = patch;
  if (schedule) checkSchedule(schedule);
  if (when !== undefined) changeCondition(routine, schedule || routine.schedule, when);
  startAfresh(routine, patch);
  const given = Object.entries(patch).filter(([field, value]) => value !== undefined && field !== 'when');
  Object.assign(routine, Object.fromEntries(given));
  if (routine.reminder && patch.prompt) routine.reminder = patch.prompt;
  if (schedule) followSchedule(routine, schedule, description);
  if (routine.when && !isEventful(routine.schedule)) delete routine.when;
  if (schedule === WEBHOOK && !routine.hookSecret) giveNewKey(routine);
  saveAndTell(routine.agentId);
  return routine;
}

export function remove(id: string) {
  const agentId = routineWith(id)?.agentId;
  dropRoutine(id);
  forgetScript(id);
  save();
  if (agentId) tellWindow(agentId);
}
