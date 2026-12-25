import { now } from '../../../lib/store.ts';
import * as Usage from '../../usage/index.ts';
import * as Lighter from '../lighter/index.ts';
import * as Mishaps from '../mishaps/index.ts';
import { routineWith, saveAndTell } from '../repository.ts';
import type { Mishap, Routine, RoutineRun, RunReason } from '../types.ts';
import { isStopped } from './able.ts';
import { giveUp } from './givingUp.ts';
import { report } from './runner.ts';
import { tellDone, tellSignIn } from './telling.ts';

export const MOST_EXTRA = 40_000;
const REPORTS_KEPT = 3;
const LONGEST_REPORT = 1500;
const RUNS_KEPT = 50;
const QUIET_CHECKED = 500;
const NEVER_GIVE_UP: RunReason[] = ['manual', 'trial'];
const FOUND_NOTHING =
  /\b(nothing (new|to report|worth|found|came up|changed|stood out|important)|no (new|fresh) \w+|no (updates|changes|news|finds)|found nothing|all quiet)\b/i;

export interface StartedRun {
  routine: Routine;
  run: RoutineRun;
  why: RunReason;
  extra: string;
  itemIds: string[];
}
interface Outcome {
  isOk: boolean;
  isSilent: boolean;
  said?: string;
}

function holdRoutine({ routine, run, why, extra }: StartedRun, told: Mishap | null, said?: string) {
  const mishap = told || {
    kind: 'error',
    what: Mishaps.plainError(said),
    site: '',
    url: '',
    app: '',
    mail: '',
  };
  const hold = {
    ...Mishaps.after(routine.hold, mishap, now()),
    extra: String(extra || '').slice(-MOST_EXTRA),
  };
  routine.hold = hold;
  run.why = hold.what;
  if (why === 'manual' && hold.kind === 'error') hold.next = 0;
}

function closeRun({ routine, run }: StartedRun, { isOk, isSilent, said = '' }: Outcome) {
  run.status = isOk ? 'completed' : 'failed';
  run.finishedAt = now();
  run.quiet = isOk && (isSilent || FOUND_NOTHING.test(String(said || '').slice(0, QUIET_CHECKED)));
  run.costUsd = isSilent ? 0 : Usage.runCost(routine.agentId, run);
  if (!isSilent) {
    const latest = { at: run.startedAt, ok: isOk, said: (said || '').slice(0, LONGEST_REPORT) };
    routine.recent = [...(routine.recent || []), latest].slice(-REPORTS_KEPT);
  }
  routine.runs = routine.runs.slice(-RUNS_KEPT);
}

function hasGivenUp({ routine, why }: StartedRun, isOk: boolean) {
  if (isOk) {
    delete routine.failStreak;
    return false;
  }
  if (routine.hold?.kind === 'signin') {
    if (!routine.hold.app && routine.hold.tries.length === 1) tellSignIn(routine);
    return false;
  }
  return !NEVER_GIVE_UP.includes(why) && !isStopped(routine.agentId) && giveUp(routine);
}

export function finishRun(started: StartedRun, went: boolean, said?: string, isSilent = false) {
  const { routine, run, itemIds } = started;
  const { id, agentId } = routine;
  const told = Mishaps.take(agentId);
  const isOk = went && !told;
  if (!routineWith(id)) return;
  if (isOk) delete routine.hold;
  else if (!isStopped(agentId)) holdRoutine(started, told, said);
  closeRun(started, { isOk, isSilent, said });
  if (hasGivenUp(started, isOk)) {
    saveAndTell(agentId);
    return;
  }
  if (isOk && !isSilent) tellDone(routine, said);
  Lighter.done(routine, run, isOk, said, itemIds);
  saveAndTell(agentId);
  if (!isSilent) report(agentId, routine.name, said);
}
