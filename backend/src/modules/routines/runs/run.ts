import { now, rid } from '../../../lib/store.ts';
import * as Lighter from '../lighter/index.ts';
import * as Mishaps from '../mishaps/index.ts';
import { addNotice, routineWith, save, saveAndTell } from '../repository.ts';
import type { Routine, RoutineRun, RunNow, RunReason } from '../types.ts';
import { isRunning, isStopped } from './able.ts';
import type { StartedRun } from './finish.ts';
import { finishRun, MOST_EXTRA } from './finish.ts';
import { openingOf } from './opening.ts';
import { remind } from './reminder.ts';
import { isConnected, startTurn } from './runner.ts';

const joined = (...parts: (string | undefined)[]) => parts.filter(Boolean).join('\n\n');

function leaveOut(routine: Routine, answer: string) {
  routine.lastCheck = now();
  save();
  return answer;
}

function keepForLater(routine: Routine, extra: string) {
  const hold = routine.hold!;
  hold.missed++;
  hold.extra = joined(hold.extra, extra).slice(-MOST_EXTRA);
  saveAndTell(routine.agentId);
  return 'waiting';
}

function reasonNotToRun(routine: Routine, why: RunReason, extra: string) {
  if (why === 'manual') return undefined;
  if (isStopped(routine.agentId)) return leaveOut(routine, 'skipped');
  if (isRunning(routine)) return leaveOut(routine, 'busy');
  const mustWait = why === 'webhook' && Mishaps.waits(routine.hold, now());
  return mustWait ? keepForLater(routine, extra) : undefined;
}

function startRun(routine: Routine, why: RunReason): RoutineRun {
  const run = { id: rid('run_'), startedAt: now(), reason: why, status: 'running' };
  Mishaps.forget(routine.agentId);
  routine.runs.push(run);
  routine.lastCheck = now();
  saveAndTell(routine.agentId);
  addNotice(routine.agentId, `Running routine “${routine.name}”`);
  return run;
}

const ask = (started: StartedRun, extra: string) =>
  startTurn(started.routine.agentId, openingOf(started.routine, started.why, extra), (went, said) =>
    finishRun(started, went, said),
  );

async function askLighter(started: StartedRun) {
  const { routine, run, extra } = started;
  const prepared = await Lighter.prepare(routine, run);
  if (!routineWith(routine.id)) return;
  if (prepared.nothing) {
    addNotice(routine.agentId, prepared.nothing);
    finishRun(started, true, prepared.nothing, true);
    return;
  }
  started.itemIds = prepared.ids || [];
  ask(started, joined(extra, prepared.extra));
}

export const runNow: RunNow = (id, why = 'manual', extra = '') => {
  const routine = routineWith(id);
  if (!routine) return undefined;
  if (routine.reminder) return void remind(routine, routine.reminder);
  if (!isConnected()) return undefined;
  const reason = reasonNotToRun(routine, why, extra);
  if (reason) return reason;
  const started: StartedRun = { routine, run: startRun(routine, why), why, extra, itemIds: [] };
  if (why !== 'trial' && !Lighter.isOn(routine)) ask(started, extra);
  else askLighter(started).catch(error => finishRun(started, false, error.message));
  return undefined;
};
