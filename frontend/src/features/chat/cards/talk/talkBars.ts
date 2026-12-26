import type { TalkLine } from '@shared/talks.ts';

export const WAVE = { width: 900, top: 20, height: 144 };
const MOST_BARS = 140;
const PAUSE = 0.6;
const EDGE = 3;
const MIDDLE = 101;
const BELOW = 107;
const LONGEST_WORD = 12;

export interface Bar {
  line: number;
  from: number;
  to: number;
  x: number;
  path: string;
}

const wordsIn = (text: string) => text.split(/\s+/).filter(Boolean);
export const wordsOfLines = (lines: TalkLine[]) => lines.map(({ text }) => wordsIn(text));

function shapeOf(x: number, isYou: boolean, letters: number, place: number) {
  const height = 9 + Math.min(LONGEST_WORD, letters) * 5.4 * (0.72 + 0.28 * Math.sin(place * 1.7));
  const [start, end] = isYou ? [MIDDLE, 97 - height] : [BELOW, BELOW + height * 0.72];
  return `M${x.toFixed(1)} ${start}V${end.toFixed(1)}`;
}

export function barsOf(lines: TalkLine[]) {
  const spoken = wordsOfLines(lines);
  const perBar = Math.max(1, Math.ceil(spoken.flat().length / MOST_BARS));
  const parts = spoken.flatMap((words, line) =>
    Array.from({ length: Math.ceil(words.length / perBar) }, (_, part) => ({
      line,
      from: part * perBar,
      to: Math.min(words.length, (part + 1) * perBar),
    })),
  );
  const gap = WAVE.width / (parts.length + lines.length * PAUSE);
  const bars: Bar[] = parts.map((part, place) => {
    const words = spoken[part.line]?.slice(part.from, part.to) ?? [];
    const x = (place + part.line * PAUSE) * gap + EDGE;
    const letters = words.join('').length / Math.max(1, words.length);
    return { ...part, x, path: shapeOf(x, lines[part.line]?.who === 'you', letters, place) };
  });
  return { bars, perBar };
}

export function middleOf(bars: Bar[], line: number) {
  const own = bars.filter(bar => bar.line === line);
  const [first, last] = [own.at(0), own.at(-1)];
  return first && last ? (first.x + last.x) / 2 / WAVE.width : 0;
}

export function nearestBar(bars: Bar[], share: number) {
  const x = share * WAVE.width;
  return bars.reduce(
    (best, bar, place) => (Math.abs(bar.x - x) < Math.abs((bars[best]?.x ?? 0) - x) ? place : best),
    0,
  );
}
