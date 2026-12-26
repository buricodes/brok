import { expect, test } from 'vitest';
import type { TalkLine } from '@shared/talks.ts';
import { barsOf, middleOf, nearestBar, WAVE } from './talkBars.ts';

const line = (who: TalkLine['who'], text: string): TalkLine => ({ who, text, at: 0 });

test('every word is one bar, yours up and mine down', () => {
  const { bars, perBar } = barsOf([line('you', 'White tulips please'), line('brok', 'Good choice')]);
  expect(perBar).toBe(1);
  expect(bars.map(bar => bar.line)).toEqual([0, 0, 0, 1, 1]);
  const ends = bars.map(({ path }) => Number(path.split('V')[1]));
  expect(ends.slice(0, 3).every(end => end < 97)).toBe(true);
  expect(ends.slice(3).every(end => end > 107)).toBe(true);
});

test('a long talk shares bars and still fits', () => {
  const lines = Array.from({ length: 60 }, (_, place) =>
    line(place % 2 ? 'brok' : 'you', 'one two three four five six seven eight'),
  );
  const { bars, perBar } = barsOf(lines);
  expect(perBar).toBe(4);
  expect(bars).toHaveLength(120);
  expect(bars.at(-1)?.x).toBeLessThanOrEqual(WAVE.width);
});

test('the bar under the mouse and the middle of a sentence are found', () => {
  const { bars } = barsOf([line('you', 'one two three'), line('brok', 'four five six')]);
  expect(nearestBar(bars, 0)).toBe(0);
  expect(nearestBar(bars, 1)).toBe(5);
  expect(nearestBar(bars, middleOf(bars, 1))).toBe(4);
});
