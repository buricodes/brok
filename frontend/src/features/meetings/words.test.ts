import { expect, test } from 'vitest';
import type { Meeting, SpokenLine } from '@shared/meetings.ts';
import { briefLines, detailsInWords, whenInWords } from './home/nextMeetingWords.ts';
import { legendFor, lineAt } from './notes/noteWords.ts';
import { clock, lengthInWords } from './words.ts';

const NEXT = { title: 'Tea', start: 0, end: 60_000, who: [], where: '', brief: null };
const MEETING = { missing: false, state: 'done', fault: '', mine: ['x'], audio: true, lines: [] };
const legend = (part: object) => legendFor({ ...MEETING, ...part } as unknown as Meeting);

test('times and lengths in words', () => {
  expect(clock(65.9)).toBe('1:05');
  expect([20, 480, 7000].map(lengthInWords)).toEqual(['under a minute', '8 min', '1 h 57 min']);
});

test('says when the next meeting is', () => {
  expect(whenInWords(0, 10)).toBe('Now');
  expect(whenInWords(60_000, 0)).toBe('Next, in 1 minute');
  expect(whenInWords(120_000, 0)).toBe('Next, in 2 minutes');
  expect(whenInWords(3_600_000, 0)).toMatch(/^Next, at \d\d:\d\d$/);
});

test('says where and with whom', () => {
  expect(detailsInWords({ ...NEXT, where: 'https://meet.google.com/x' })).toMatch(/ on Google Meet$/);
  expect(detailsInWords({ ...NEXT, where: 'https://odd.example' })).not.toContain('odd');
  expect(detailsInWords({ ...NEXT, where: 'Room 2', who: ['A', 'B', 'C', 'D', 'E'] })).toMatch(
    / in Room 2, with A, B, C, D and 1 more$/,
  );
  expect(briefLines({ ...NEXT, brief: { last: 'Fine', open: '', ready: '' } })).toHaveLength(1);
});

test('finds the line that was being said', () => {
  const lines = [0, 10, 20].map(at => ({ at })) as SpokenLine[];
  expect([0, 9, 9.6, 19, 99].map(at => lineAt(lines, at))).toEqual([0, 0, 1, 1, 2]);
});

test('explains what the notes are made of', () => {
  expect(legend({})).toBe('White is what you wrote. Grey is what Brok added. Press a time to hear it.');
  expect(legend({ state: 'writing' })).toMatch(/your own words/);
  expect(legend({ missing: true, state: 'writing' })).toMatch(/lost the line/);
  expect(legend({ fault: 'Nothing was heard' })).toBe('Nothing was heard');
});
