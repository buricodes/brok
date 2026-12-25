import { now } from '../../../lib/store.ts';
import * as Routines from '../../routines/index.ts';
import type { Routine } from '../../routines/types.ts';
import { DAY } from '../days.ts';
import type { DailyTip } from '../types.ts';
import { dailyChange, dropDailyChange, keepDailyChange, routineWith, save } from './repository.ts';

const DAILY = /^(\d{1,2}) (\*(?:\/\d+)?|[\d,]+(?:-\d+(?:\/\d+)?)?) (\S+ \S+ \S+)$/;
const USUAL_HOUR = 9;
const KEPT_FOR = 14 * DAY;
const DAYS_COUNTED = 7;
const RUNS_COMPARED = 10;
const LEAST_RUNS = 8;
const MOSTLY_QUIET = 0.8;
const MORE_THAN_DAILY = 1.2;

function onceADay(schedule: string) {
  const [, minute, hours, days] = DAILY.exec(schedule) || [];
  if (!hours) return '';
  const hour = hours.startsWith('*') ? USUAL_HOUR : Number(/^\d+/.exec(hours)![0]);
  return `${minute} ${hour} ${days}`;
}

function timeWords(schedule: string) {
  const [minute = '', hour] = schedule.split(' ');
  return `once a day at ${hour}:${minute.padStart(2, '0')}`;
}

function runsPerDay({ runs }: Routine) {
  const since = now() - DAYS_COUNTED * DAY;
  const byItself = runs.filter(
    run => run.startedAt > since && run.reason !== 'manual' && run.reason !== 'trial',
  );
  return byItself.length / DAYS_COUNTED;
}

export function dailyTip(routine: Routine): DailyTip | null {
  const { id, agentId, name, schedule, isEnabled } = routine;
  const base = { id, bot: agentId, name, kind: 'daily' } as const;
  const change = dailyChange(id);
  if (change && now() - change.at < KEPT_FOR && schedule === change.set)
    return { ...base, status: 'on', when: timeWords(schedule) };
  const known = routine.runs
    .filter(run => run.status === 'completed' && typeof run.quiet === 'boolean')
    .slice(-RUNS_COMPARED);
  const quiet = known.filter(run => run.quiet).length;
  if (!isEnabled || known.length < LEAST_RUNS || quiet / known.length < MOSTLY_QUIET) return null;
  const often = runsPerDay(routine);
  if (often <= MORE_THAN_DAILY || !onceADay(schedule)) return null;
  return { ...base, status: 'ask', quiet, of: known.length, less: Math.max(2, Math.round(often)) };
}

export function goDaily(id: string) {
  const routine = routineWith(id);
  const next = routine && onceADay(routine.schedule);
  if (!next) throw new Error('That routine changed. Set its time in Routines.');
  keepDailyChange(id, routine.schedule, next);
  Routines.update(id, { schedule: next });
}

export function undoDaily(id: string) {
  const change = dailyChange(id);
  if (!change) return;
  dropDailyChange(id);
  if (routineWith(id)) Routines.update(id, { schedule: change.was });
  save();
}
