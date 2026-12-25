import { now } from '../../../lib/store.ts';
import * as Lighter from '../lighter/index.ts';
import { allRoutines } from '../repository.ts';
import { runNow } from '../runs/run.ts';
import { connectRunner } from '../runs/runner.ts';
import type { Report, Routine, StartTurn } from '../types.ts';
import { lookForMail } from './newMail.ts';
import { tick } from './ticking.ts';

const TICK_EVERY = 20_000;
const MAIL_EVERY = 5 * 60_000;
const FIRST_MAIL_AFTER = 30_000;

function endInterruptedRuns(routine: Routine) {
  for (const run of routine.runs) {
    if (run.status !== 'running') continue;
    run.status = 'failed';
    run.finishedAt = now();
    run.why = 'Brok was closed or restarted while it ran.';
  }
}

export function startScheduler(startTurn: StartTurn, report: Report) {
  connectRunner(startTurn, report);
  Lighter.wire(startTurn, runNow);
  for (const routine of allRoutines()) {
    routine.lastCheck ??= now();
    endInterruptedRuns(routine);
  }
  setInterval(tick, TICK_EVERY);
  tick();
  setInterval(lookForMail, MAIL_EVERY);
  setTimeout(lookForMail, FIRST_MAIL_AFTER);
}
