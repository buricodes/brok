import type { Hold, Mishap } from '../types.ts';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PAUSES = [20 * MINUTE, 70 * MINUTE, 270 * MINUTE];
const RETRY_AFTER = 5 * MINUTE;
const TRIES_KEPT = 8;
const MOST_AHEAD = 2;

const isSame = (hold: Hold, mishap: Mishap) =>
  hold.kind === mishap.kind && (hold.app || hold.site) === (mishap.app || mishap.site);

function nextTry(kind: string, tries: number, time: number) {
  if (kind === 'signin') return time + DAY;
  if (kind === 'error') return tries === 1 ? time + RETRY_AFTER : 0;
  const pause = kind === 'blocked' && PAUSES[tries - 1];
  return pause ? time + pause : 0;
}

export function after(hold: Hold | undefined, mishap: Mishap, time: number): Hold {
  const before = hold && isSame(hold, mishap) ? hold : null;
  const tries = [...(before?.tries ?? []), time].slice(-TRIES_KEPT);
  return {
    ...mishap,
    tries,
    since: before ? before.since : time,
    missed: before?.missed || 0,
    next: nextTry(mishap.kind, tries.length, time),
  };
}

export const waits = (hold: Hold | undefined, time: number) =>
  !!hold && !!hold.next && hold.next > time && (hold.kind !== 'error' || hold.skip);

export function plan(hold: Hold | undefined, regular?: number) {
  if (!hold || hold.kind !== 'blocked' || hold.skip || !hold.next) return [];
  const ahead: number[] = [];
  let next = hold.next;
  for (const pause of PAUSES.slice(hold.tries.length)) {
    ahead.push(next);
    next += pause;
  }
  const isRegularLater = !!regular && regular > (ahead.at(-1) || 0);
  return [...ahead.slice(0, MOST_AHEAD), ...(isRegularLater ? [regular] : [])];
}
