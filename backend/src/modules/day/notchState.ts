import { nextMeeting } from './calendar.ts';
import { openNudge } from './nudges.ts';
import { reportOf } from './report.ts';
import { memory } from './repository.ts';
import { isPaused } from './settings.ts';
import { today } from './time.ts';

const MOST_ACTIVITIES = 4;

export function notchState() {
  const { off, paused, goal, summaries, seen } = memory();
  if (off) return null;
  const day = today();
  const report = reportOf(day);
  return {
    on: true,
    date: day,
    paused: isPaused() ? { until: paused!.until } : null,
    focus: report.focus,
    goal,
    active: report.active,
    first: report.first,
    now: report.now,
    runs5: report.runs5,
    blocks: report.blocks.map(({ start, end }) => ({ start, end })),
    longest: report.longest,
    top: Object.entries(report.byCat)
      .filter(([activity]) => activity !== 'away')
      .slice(0, MOST_ACTIVITIES),
    switches: report.switches,
    line: summaries[day]?.line || '',
    summaryReady: seen[day] === false,
    nudge: openNudge(),
    soon: nextMeeting(),
  };
}
