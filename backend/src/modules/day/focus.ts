import { isFocus } from './categories.ts';
import { addMinutes, largestFirst } from './minutes.ts';
import { roundedSpan, roundToTenth } from './time.ts';
import type { FocusBlock, Minutes, Segment, Stretch } from './types.ts';

const SHORTEST_FOCUS_MINUTES = 25;
export const LONGEST_BREAK_MINUTES = 1.5;
const ROUNDING_MINUTES = 0.01;
const SHORTEST_STRETCH_MINUTES = 10;
export const LONGEST_GAP_MINUTES = 5;

interface OpenBlock {
  start: number;
  end: number;
  apps: Minutes;
}

const lengthOf = ({ start, end }: { start: number; end: number }) => end - start;
const roundedMinutes = (minutes: Minutes): Minutes =>
  Object.fromEntries(Object.entries(minutes).map(([name, length]) => [name, roundToTenth(length)]));

function openBlocks(segments: Segment[]) {
  const blocks: OpenBlock[] = [];
  let current: OpenBlock | null = null;
  for (const segment of segments) {
    if (!isFocus(segment.cat)) {
      if (lengthOf(segment) > LONGEST_BREAK_MINUTES) current = null;
      continue;
    }
    if (!current || segment.start - current.end > LONGEST_BREAK_MINUTES + ROUNDING_MINUTES) {
      current = { start: segment.start, end: segment.end, apps: {} };
      blocks.push(current);
    }
    current.end = segment.end;
    addMinutes(current.apps, segment.app!, lengthOf(segment));
  }
  return blocks;
}

export const focusBlocks = (segments: Segment[]): FocusBlock[] =>
  openBlocks(segments)
    .filter(block => lengthOf(block) >= SHORTEST_FOCUS_MINUTES)
    .map(block => ({
      ...roundedSpan(block),
      main: largestFirst(block.apps)[0]![0],
      apps: roundedMinutes(block.apps),
    }));

export const longestOf = (blocks: FocusBlock[]) =>
  blocks.slice().sort((one, other) => lengthOf(other) - lengthOf(one))[0] || null;

export function longStretches(segments: Segment[]): Stretch[] {
  const stretches: Stretch[] = [];
  for (const { app, cat, start, end } of segments) {
    if (cat !== 'watch' && cat !== 'social') continue;
    const last = stretches[stretches.length - 1];
    if (last && last.app === app && start - last.end <= LONGEST_GAP_MINUTES) last.end = end;
    else stretches.push({ app, cat, start, end });
  }
  return stretches
    .filter(stretch => lengthOf(stretch) >= SHORTEST_STRETCH_MINUTES)
    .map(stretch => ({ ...stretch, ...roundedSpan(stretch) }));
}
