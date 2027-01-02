import type { Routine, RoutineHold } from '@shared/routines.ts';
import { isToday, isTomorrow, clockOf, lengthInWords, momentInWords } from '@/lib/times.ts';
import { numberInWords } from '../words.ts';
import { goodRunsInARow, lastRunOf } from './status.ts';
import { startOfSentence } from '@/lib/fewInWords.ts';

const LATEST_TRIES = 3;

export interface Stop {
  time: string;
  note: string;
  kind: 'failed' | 'next' | 'later';
}

export const placeOf = (hold: RoutineHold) => hold.mail || hold.site || 'a website';

export function missedRuns(hold: RoutineHold) {
  const missed = (hold.missed ?? 0) + hold.tries.length;
  const since = momentInWords(hold.since);
  if (missed > 1) return `${numberInWords(missed)} runs could not do their work since ${since}.`;
  return `The run ${isToday(hold.since) ? 'at' : 'on'} ${since} could not do its work.`;
}

export function blockedNote(routine: Routine, hold: RoutineHold) {
  const { next } = routine.look;
  const later = next ? ` The next run is as usual, ${momentInWords(next)}.` : ' ';
  return `${numberInWords(hold.tries.length)} tries did not work.${later}`;
}

export function failedNote(routine: Routine) {
  const { hold, next } = routine.look;
  const reason = hold?.what || lastRunOf(routine)?.why || 'Brok does not know why.';
  if (hold?.next && hold.next > Date.now())
    return `${reason} It tries again ${isToday(hold.next) ? 'at ' : ''}${momentInWords(hold.next)}.`;
  return next ? `${reason} The next run is as usual, ${momentInWords(next)}.` : reason;
}

export function goodNote(routine: Routine) {
  const last = lastRunOf(routine);
  const { next } = routine.look;
  if (!last) return next ? `It starts ${momentInWords(next)}.` : 'It starts when something comes in.';
  const amount = goodRunsInARow(routine);
  const row = amount > 1 ? `${numberInWords(amount)} runs in a row without a problem. ` : '';
  return `${row}The last one took ${lengthInWords(last.at, last.end)}.`;
}

export function startWords({ look }: Routine) {
  const isLink = look.on === 'link';
  const start = isLink ? 'Starts when its web link is called' : 'Starts when an email arrives';
  const only = look.only
    ? `, ${isLink ? 'only when it talks ' : 'only '}${look.only}`
    : isLink
      ? ', every time'
      : ', any email';
  const passed = look.passed ? `${look.passed.toLocaleString('en-GB')} did not fit and used no AI. ` : '';
  return `${start}${only}. ${passed}`;
}

function timeOfStop(time: number, isUsual: boolean) {
  if (isToday(time)) return clockOf(time);
  if (isTomorrow(time)) return isUsual ? 'Tomorrow' : clockOf(time);
  return startOfSentence(momentInWords(time));
}

export function stopsOf(routine: Routine, hold: RoutineHold): Stop[] {
  const tried = hold.tries.slice(-LATEST_TRIES).map((time, place): Stop => ({
    time: timeOfStop(time, false),
    note: place ? 'Still no' : 'Turned away',
    kind: 'failed',
  }));
  const ahead = hold.ahead.map((time, place): Stop => {
    const isUsual = place === hold.ahead.length - 1 && time === routine.look.next;
    const note = isUsual ? 'As usual' : place ? 'If needed' : 'Next try';
    return { time: timeOfStop(time, isUsual), note, kind: place ? 'later' : 'next' };
  });
  return [...tried, ...ahead];
}
