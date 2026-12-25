import * as Conditions from './conditions.ts';
import * as Mishaps from './mishaps/index.ts';
import { inboxOf, isEmail, isSpecial, nextRun, WEBHOOK } from './schedule.ts';
import type { Hold, Routine, RoutineRun } from './types.ts';

const RUNS_SHOWN = 10;

const shownRun = (run: RoutineRun) => ({
  s: run.status,
  at: run.startedAt,
  end: run.finishedAt || 0,
  why: run.why || '',
  c: run.reason === 'caught',
});

const shownHold = (hold: Hold, regular?: number) => ({
  kind: hold.kind,
  what: hold.what,
  site: hold.site,
  url: hold.url,
  app: hold.app,
  mail: hold.mail,
  tries: hold.tries,
  since: hold.since,
  next: hold.next,
  skip: !!hold.skip,
  missed: hold.missed,
  ahead: Mishaps.plan(hold, regular),
});

function eventOf(schedule: string) {
  if (isEmail(schedule)) return 'email';
  return schedule === WEBHOOK ? 'link' : '';
}

export function look(routine: Routine) {
  const { schedule, when, hold } = routine;
  const regular = routine.isEnabled && !isSpecial(schedule) ? nextRun(schedule) : 0;
  return {
    id: routine.id,
    runs: routine.runs.slice(-RUNS_SHOWN).map(shownRun),
    prompt: routine.prompt,
    when: when || null,
    only: Conditions.say(when),
    passed: routine.passed || 0,
    on: eventOf(schedule),
    inbox: inboxOf(schedule) || '',
    next: regular || 0,
    calls: (routine.calls || []).map(({ at, text }) => ({ at, text, hit: Conditions.call(when, text) })),
    hold: hold ? shownHold(hold, regular) : null,
  };
}
