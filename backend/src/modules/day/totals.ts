import { addMinutes, inWholeMinutes, largestFirst } from './minutes.ts';
import type { Lanes, Minutes, Segment, Totals } from './types.ts';

const MOST_ON_OTHER_SCREENS = 20;

export function totalsOf(segments: Segment[]): Totals {
  const byCat: Minutes = {};
  const byApp: Minutes = {};
  for (const { app, cat, start, end, paused } of segments) {
    if (paused) continue;
    addMinutes(byCat, cat, end - start);
    if (app) addMinutes(byApp, app, end - start);
  }
  const active = Object.entries(byCat)
    .filter(([activity]) => activity !== 'away')
    .reduce((sum, [, minutes]) => sum + minutes, 0);
  return { byCat, byApp, active, away: byCat.away || 0 };
}

export function onOtherScreens(lanes: Lanes): Minutes {
  const minutes: Minutes = {};
  for (const segment of Object.values(lanes).flat())
    if (segment.onscreen) minutes[segment.app] = (minutes[segment.app] || 0) + segment.end - segment.start;
  const seen = largestFirst(inWholeMinutes(minutes)).filter(([, length]) => length >= 1);
  return Object.fromEntries(seen.slice(0, MOST_ON_OTHER_SCREENS));
}
