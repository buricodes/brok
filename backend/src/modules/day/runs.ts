import { addMinutes, largestFirst } from './minutes.ts';
import type { Minutes, Run, Segment } from './types.ts';

const LEAST_PART_FILLED = 0.5;
const PAUSED = 'paused';

interface OpenRun {
  cat: string | null;
  start: number;
  end: number;
}

function mainActivity(segments: Segment[], from: number, to: number) {
  const minutes: Minutes = {};
  for (const segment of segments) {
    const overlap = Math.min(segment.end, to) - Math.max(segment.start, from);
    if (overlap > 0) addMinutes(minutes, segment.paused ? PAUSED : segment.cat, overlap);
  }
  const filled = Object.values(minutes).reduce((sum, length) => sum + length, 0);
  const [main] = largestFirst(minutes);
  return main && filled >= (to - from) * LEAST_PART_FILLED ? main[0] : null;
}

function runsBetween(segments: Segment[], from: number, to: number, step: number) {
  const runs: OpenRun[] = [];
  const steps = Math.max(0, Math.ceil((to - from) / step));
  for (let n = 0; n < steps; n++) {
    const start = from + n * step;
    const cat = mainActivity(segments, start, start + step);
    const last = runs[runs.length - 1];
    if (last && last.cat === cat) last.end = start + step;
    else runs.push({ cat, start, end: start + step });
  }
  return runs;
}

export const startOfDay = (segments: Segment[]) =>
  segments.find(segment => segment.cat !== 'away')?.start ?? null;

export function runsOf(segments: Segment[], { until, step }: { until: number; step: number }): Run[] {
  const first = startOfDay(segments);
  if (first === null) return [];
  const from = Math.floor(first / step) * step;
  const to = Math.ceil(until / step) * step;
  return runsBetween(segments, from, to, step)
    .filter((run): run is Run => !!run.cat)
    .map(run => (run.cat === PAUSED ? { ...run, cat: 'other', paused: true } : run));
}
