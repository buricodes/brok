import { addMinutes } from './minutes.ts';
import { reportOf } from './report.ts';
import { DAY_MS, dayOf } from './time.ts';
import type { Day, Minutes } from './types.ts';

const DAYS = 7;
const FIRST_HOUR = 7;
const LAST_HOUR = 21;

const reportsBefore = (end: number) =>
  Array.from({ length: DAYS }, (_, index) => reportOf(dayOf(end - (DAYS - 1 - index) * DAY_MS)));

function focusByHour({ date, blocks }: Day) {
  const minutes: number[] = Array(LAST_HOUR - FIRST_HOUR).fill(0);
  for (const block of blocks)
    for (let hour = FIRST_HOUR; hour < LAST_HOUR; hour++) {
      const overlap = Math.min(block.end, (hour + 1) * 60) - Math.max(block.start, hour * 60);
      minutes[hour - FIRST_HOUR]! += Math.max(0, overlap);
    }
  return { date, minutes: minutes.map(Math.round) };
}

function bestOf(reports: Day[]) {
  const best = reports.reduce((most, report) => (report.focus > most.focus ? report : most));
  return best.focus ? { date: best.date, focus: best.focus } : null;
}

const longestOf = (reports: Day[]) =>
  reports
    .flatMap(({ date, longest }) => (longest ? [{ date, ...longest }] : []))
    .sort((one, other) => other.end - other.start - (one.end - one.start))[0] || null;

function sumByCategory(reports: Day[]) {
  const sum: Minutes = {};
  for (const { byCat } of reports)
    for (const [category, minutes] of Object.entries(byCat)) addMinutes(sum, category, minutes);
  return sum;
}

export function week(end = Date.now()) {
  const reports = reportsBefore(end);
  const lastWeek = reportsBefore(end - DAYS * DAY_MS);
  return {
    from: reports[0]!.date,
    to: reports[DAYS - 1]!.date,
    days: reports.map(({ date, byCat, focus, switches, active, away }) => ({
      date,
      byCat,
      focus,
      switches,
      active,
      away,
    })),
    focusByHour: reports.map(focusByHour),
    byCatLastWeek: sumByCategory(lastWeek),
    best: bestOf(reports),
    longest: longestOf(reports),
  };
}
