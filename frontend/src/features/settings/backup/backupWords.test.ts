import { expect, test } from 'vitest';
import { sizeInWords } from './backupWords.ts';

test('sizes are short', () => {
  expect(sizeInWords(10)).toBe('1 KB');
  expect(sizeInWords(999_999)).toBe('1000 KB');
  expect(sizeInWords(2_449_000_000)).toBe('2449.0 MB');
});
