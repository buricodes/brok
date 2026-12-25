import { expect, test } from 'vitest';
import { isTooLong, lengthNote, postLength } from './postLength.ts';

test.each([
  ['hello', 5],
  ['see https://example.com/a/very/long/address/that/goes/on/and/on ok', 30],
  ['你好', 4],
  ['👩‍👩‍👧 hi', 5],
  ['e\u0301', 1],
  ['', 0],
])('%s counts as X counts it', (text, length) => expect(postLength(text)).toBe(length));

test('the note shows near the end only', () => {
  expect(lengthNote('a'.repeat(100))).toBe('');
  expect(lengthNote('a'.repeat(220))).toBe('60 left');
  expect(lengthNote('a'.repeat(281))).toBe('1 too many');
  expect(isTooLong('a'.repeat(281))).toBe(true);
  expect(isTooLong('a'.repeat(281), true)).toBe(false);
});
