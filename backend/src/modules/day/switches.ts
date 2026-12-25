import type { Pair, Segment } from './types.ts';

const HOURS = 24;
const MOST_PAIRS = 5;

const pairKey = (one: string, other: string) => [one, other].sort().join('\u0000');
function pairOf([key, n]: [string, number]): Pair {
  const [a, b] = key.split('\u0000') as [string, string];
  return { a, b, n };
}

export function switchesOf(segments: Segment[]) {
  const byHour: number[] = Array(HOURS).fill(0);
  const pairs: Record<string, number> = {};
  let count = 0;
  let previous: string | null = null;
  for (const { app, start, paused } of segments) {
    if (paused || !app) continue;
    if (previous && app !== previous) {
      const key = pairKey(previous, app);
      count++;
      byHour[Math.floor(start / 60) % HOURS]!++;
      pairs[key] = (pairs[key] || 0) + 1;
    }
    previous = app;
  }
  const mostSwapped = Object.entries(pairs)
    .map(pairOf)
    .sort((one, other) => other.n - one.n)
    .slice(0, MOST_PAIRS);
  return { switches: count, switchesByHour: byHour, pairs: mostSwapped };
}
