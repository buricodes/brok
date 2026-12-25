import { expect, test } from 'vitest';
import type { TriedEmail } from '@shared/routines.ts';
import { commonSenders, isCallAbout, resultInWords, senderInWords, withChange } from './startWords.ts';

const from = (sender: string): TriedEmail => ({
  id: sender,
  from: sender,
  subject: '',
  at: 0,
  file: false,
  hit: false,
});

test('a condition with nothing left in it is no condition', () => {
  expect(withChange({ file: true }, { file: undefined })).toBeNull();
  expect(withChange({ file: true }, { known: true })).toEqual({ file: true, known: true });
});

test('senders are counted by address, most common first', () => {
  const emails = [
    from('Bo <bo@example.com>'),
    from('Lee <lee@example.com>'),
    from('Lee R <lee@example.com>'),
  ];
  expect(commonSenders(emails).map(({ address }) => address)).toEqual(['lee@example.com', 'bo@example.com']);
});

test('calls and results are put in words', () => {
  expect(senderInWords({ known: true })).toBe('from someone I know');
  expect(isCallAbout({ about: ['Rent'] }, 'the rent is due')).toBe(true);
  expect(isCallAbout({ about: ['Rent'] }, 'hello')).toBe(false);
  expect(resultInWords(0, 'your last 5 emails')).toBe('None of your last 5 emails would have started it');
});
