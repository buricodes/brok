import { calendarMeetings } from './calendar.ts';
import { isMeetingApp } from './categories.ts';
import { focusBlocks, longestOf, longStretches } from './focus.ts';
import { inWholeMinutes, largestFirst } from './minutes.ts';
import { memory } from './repository.ts';
import { runsOf, startOfDay } from './runs.ts';
import { segmentsOf } from './segments.ts';
import { switchesOf } from './switches.ts';
import { midnightOf, MINUTE_MS, roundedSpan, roundToTenth, today } from './time.ts';
import { onOtherScreens, totalsOf } from './totals.ts';
import type { Day, DayMeeting, Minutes, Segment } from './types.ts';
import { watchedVideos } from './videos.ts';

const RUN_MINUTES = 5;
const SHORTEST_CALL_MINUTES = 5;
const LONGEST_CALL_GAP_MINUTES = 5;

const wholeAndSorted = (minutes: Minutes) => largestFirst(inWholeMinutes(minutes));
const roundedOrNull = (minutes: number | null) => (minutes === null ? null : roundToTenth(minutes));

const minutesNow = (day: string) =>
  day === today() ? roundToTenth((Date.now() - midnightOf(day)) / MINUTE_MS) : null;
export const endOfDay = (segments: Segment[]) => segments[segments.length - 1]?.end ?? null;

function callsOf(segments: Segment[]): DayMeeting[] {
  const calls: DayMeeting[] = [];
  for (const segment of segments) {
    if (!segment.app || !isMeetingApp(segment.app)) continue;
    const last = calls[calls.length - 1];
    if (last && segment.start - last.end < LONGEST_CALL_GAP_MINUTES) last.end = roundToTenth(segment.end);
    else calls.push({ ...roundedSpan(segment), title: segment.app });
  }
  return calls.filter(call => call.end - call.start >= SHORTEST_CALL_MINUTES);
}

const meetingsOf = (day: string, segments: Segment[]) =>
  [...callsOf(segments), ...calendarMeetings(day)].sort((one, other) => one.start - other.start);

export function reportOf(day: string): Day {
  const { segments, lanes, rows } = segmentsOf(day);
  const totals = totalsOf(segments);
  const blocks = focusBlocks(segments);
  const now = minutesNow(day);
  const last = endOfDay(segments);
  return {
    date: day,
    rows,
    now,
    first: roundedOrNull(startOfDay(segments)),
    last: roundedOrNull(last),
    active: Math.round(totals.active),
    away: Math.round(totals.away),
    byCat: Object.fromEntries(wholeAndSorted(totals.byCat)),
    byApp: Object.fromEntries(wholeAndSorted(totals.byApp).filter(([, minutes]) => minutes >= 1)),
    onScreen: onOtherScreens(lanes),
    focus: Math.round(blocks.reduce((sum, block) => sum + block.end - block.start, 0)),
    focusGoal: memory().goal,
    blocks,
    longest: longestOf(blocks),
    ...switchesOf(segments),
    videos: watchedVideos(day),
    meetings: meetingsOf(day, segments),
    stretches: longStretches(segments),
    paused: segments.filter(segment => segment.paused).map(roundedSpan),
    runs5: runsOf(segments, { until: now ?? last!, step: RUN_MINUTES }),
  };
}
