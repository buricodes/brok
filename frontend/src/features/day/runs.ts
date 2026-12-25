import type { Day, Segment } from '@shared/day.ts';
import { length } from './words.ts';

export interface Run extends Segment {
  sum?: string;
  isHit?: boolean;
}
export interface Span {
  from: number;
  to: number;
}

const STEP = 3;
const HOUR = 60;
const MORNING = 7 * HOUR;
const LATE = 20 * HOUR;

export const shareOf = (minute: number, { from, to }: Span) => ((minute - from) / (to - from)) * 100;
export const hoursIn = ({ from, to }: Span) =>
  Array.from({ length: Math.floor((to - from) / HOUR) + 1 }, (_, hour) => from + hour * HOUR);
export const lastMinuteOf = ({ now, last }: Day, { from }: Span) => now ?? last ?? from;

export function spanOf({ first, now, last }: Day): Span {
  const start = first ?? MORNING;
  const end = Math.max(now ?? 0, last ?? 0);
  const startHour = Math.floor(start / HOUR) * HOUR;
  const from = start >= LATE ? startHour - HOUR : Math.min(MORNING, startHour);
  const roomy = Math.max(from + 14 * HOUR, Math.ceil((end + 30) / HOUR) * HOUR);
  return { from, to: Math.min(from + 24 * HOUR, roomy) };
}

const shared = (segment: Segment, start: number, end: number) =>
  Math.min(segment.end, end) - Math.max(segment.start, start);

function mostIn(segments: Segment[], start: number, end: number, nameOf: (segment: Segment) => string) {
  const minutes = new Map<string, number>();
  for (const segment of segments) {
    const time = shared(segment, start, end);
    if (time > 0) minutes.set(nameOf(segment), (minutes.get(nameOf(segment)) ?? 0) + time);
  }
  return [...minutes].sort((a, b) => b[1] - a[1]);
}

function kindsOf(segments: Segment[], from: number, to: number) {
  const runs: { kind: string; start: number; end: number }[] = [];
  for (let start = from; start < to; start += STEP) {
    const found = mostIn(segments, start, start + STEP, ({ paused, cat }) => (paused ? 'paused' : cat));
    const filled = found.reduce((sum, [, time]) => sum + time, 0);
    const kind = filled >= STEP * 0.5 ? (found[0]?.[0] ?? '') : '';
    const last = runs.at(-1);
    if (last?.kind === kind) last.end = start + STEP;
    else runs.push({ kind, start, end: start + STEP });
  }
  return runs.filter(({ kind }) => kind);
}

export function runsInFront(segments: Segment[], span: Span, upTo: number): Run[] {
  return kindsOf(segments, span.from, upTo).map(({ kind, start, end }) => {
    const inside = segments.filter(({ app }) => app);
    const apps = mostIn(inside, start, end, ({ app }) => app ?? '');
    const isPaused = kind === 'paused';
    return {
      cat: isPaused ? 'other' : kind,
      paused: isPaused,
      start,
      end,
      app: apps[0]?.[0],
      sum: apps
        .slice(0, 3)
        .map(([app, time]) => `${app} ${length(Math.max(1, time))}`)
        .join(', '),
    };
  });
}

export function runsOnDisplay(segments: Segment[], span: Span, upTo: number): Run[] {
  const runs: Run[] = [];
  const keyOf = ({ app, onscreen }: Segment) => `${app}|${onscreen ? 1 : 0}`;
  for (let start = span.from; start < upTo; start += STEP) {
    const end = start + STEP;
    const top = mostIn(segments, start, end, keyOf)[0];
    if (!top || top[1] < STEP / 2) continue;
    const last = runs.at(-1);
    const source = segments.find(segment => keyOf(segment) === top[0] && shared(segment, start, end) > 0);
    if (last && keyOf(last) === top[0] && last.end === start) last.end = end;
    else if (source) runs.push({ ...source, start, end });
  }
  return runs;
}

export function closeUp(day: Day, span: Span, ranges: [number, number][]) {
  const start = Math.min(...ranges.map(([from]) => from));
  const end = Math.max(...ranges.map(([, to]) => to));
  const near = {
    from: Math.max(span.from, Math.floor((start - 30) / 30) * 30),
    to: Math.min(span.to, Math.ceil((end + 30) / 30) * 30),
  };
  const runs = runsInFront(day.segments, span, lastMinuteOf(day, span))
    .filter(run => run.end > near.from && run.start < near.to)
    .map(run => ({
      ...run,
      start: Math.max(run.start, near.from),
      end: Math.min(run.end, near.to),
      isHit: ranges.some(([from, to]) => run.start < to && run.end > from),
    }));
  return { near, runs };
}
