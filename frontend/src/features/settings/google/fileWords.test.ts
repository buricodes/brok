import { expect, test } from 'vitest';
import { dayInWords } from './fileWords.ts';

const now = new Date(2026, 11, 25, 9, 0).getTime();
const at = (day: number, hour = 8) => new Date(2026, 11, day, hour, 5).getTime();

test.each([
  [0, ''],
  [at(25), 'today at 08:05'],
  [at(24, 23), 'yesterday'],
  [at(21), 'on Monday'],
  [at(18), 'on 18 December'],
])('says when it was in words', (time, words) => {
  expect(dayInWords(time, now)).toBe(words);
});
