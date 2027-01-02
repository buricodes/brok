import { memory } from './repository.ts';
import { clockText } from './time.ts';
import type { Candidate } from './ideaTypes.ts';
import type { Day, FocusBlock, Pair, Span, Stretch } from './types.ts';
import { twoDigits } from '../../lib/twoDigits.ts';

const LEAST_VISITS = 2;
const LEAST_WATCHED_MINUTES = 40;
const LEAST_SWAPS = 25;
const BUSIEST_HOURS = 2;
const FOCUS_WORTH_KEEPING_MINUTES = 60;

function visitsByApp(stretches: Stretch[]) {
  const visits: Record<string, Stretch[]> = {};
  for (const stretch of stretches) (visits[stretch.app!] ||= []).push(stretch);
  return Object.entries(visits);
}

function takeTogether([app, visits]: [string, Stretch[]]): Candidate[] {
  const total = visits.reduce((sum, { start, end }) => sum + end - start, 0);
  if (visits.length < LEAST_VISITS || total < LEAST_WATCHED_MINUTES) return [];
  return [
    {
      id: `batch:${app}`,
      kind: 'batch',
      app,
      cat: visits[0]!.cat,
      stretches: visits.map(({ start, end }) => `${clockText(start)} to ${clockText(end)}`),
      totalMin: Math.round(total),
      ranges: visits.map(({ start, end }): Span => [start, end]),
    },
  ];
}

const busiestHours = (switchesByHour: number[]) =>
  switchesByHour
    .map((switches, hour) => ({ switches, hour }))
    .sort((one, other) => other.switches - one.switches)
    .slice(0, BUSIEST_HOURS)
    .map(({ hour }) => `${twoDigits(hour)}:00`);

const checkInTimes = ({ a, b, n }: Pair, switchesByHour: number[]): Candidate => ({
  id: `checkin:${[a, b].sort().join('+')}`,
  kind: 'checkin',
  apps: [a, b],
  swaps: n,
  busiestHours: busiestHours(switchesByHour),
});

function protectFocus(longest: FocusBlock | null): Candidate[] {
  if (!longest || longest.end - longest.start < FOCUS_WORTH_KEEPING_MINUTES) return [];
  const { start, end, main } = longest;
  return [
    {
      id: `protect:${Math.floor(start / 60)}`,
      kind: 'protect',
      from: clockText(start),
      to: clockText(end),
      minutes: Math.round(end - start),
      on: main,
      ranges: [[start, end]],
    },
  ];
}

function isStillOpen({ id, kind }: Candidate) {
  const state = memory().ideas[id]?.state;
  return state !== 'dismissed' && !(state === 'kept' && kind !== 'protect');
}

export function candidatesFor({ stretches, pairs, switchesByHour, longest }: Day): Candidate[] {
  const swapped = pairs.filter(pair => pair.n >= LEAST_SWAPS);
  return [
    ...visitsByApp(stretches).flatMap(takeTogether),
    ...swapped.map(pair => checkInTimes(pair, switchesByHour)),
    ...protectFocus(longest),
  ].filter(isStillOpen);
}
