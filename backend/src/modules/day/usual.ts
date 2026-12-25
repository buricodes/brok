import { CATEGORIES } from './categories.ts';
import { reportOf } from './report.ts';
import { isRecorded } from './repository.ts';
import { DAY_MS, dayOf, midnightOf } from './time.ts';
import type { Minutes, Usual } from './types.ts';

const WEEKS_BACK = [1, 2, 3, 4];
const WEEK_MS = 7 * DAY_MS;
const LEAST_ACTIVE_MINUTES = 60;
const LEAST_DAYS = 2;

function median(values: number[]) {
  const sorted = values.slice().sort((one, other) => one - other);
  return sorted[Math.floor((sorted.length - 1) / 2)] ?? 0;
}

export function usualFor(day: string): Usual | null {
  const noon = midnightOf(day) + DAY_MS / 2;
  const days = WEEKS_BACK.map(weeks => dayOf(noon - weeks * WEEK_MS))
    .filter(isRecorded)
    .map(reportOf)
    .filter(report => report.active >= LEAST_ACTIVE_MINUTES);
  if (days.length < LEAST_DAYS) return null;
  const byCat: Minutes = {};
  for (const activity of [...CATEGORIES.map(category => category.id), 'away'])
    byCat[activity] = median(days.map(report => report.byCat[activity] || 0));
  return {
    days: days.length,
    active: median(days.map(report => report.active)),
    focus: median(days.map(report => report.focus)),
    switches: median(days.map(report => report.switches)),
    byCat,
  };
}
