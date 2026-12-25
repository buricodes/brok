import { expect, test } from 'vitest';
import { INTERVIEW, INTERVIEW_WORDS } from '../interview.ts';
import { canPostFile, canPostWords } from './aboutX.ts';
import { shownWords, splitQuotes } from './userWords.ts';

test('notes for the Bot are not shown', () => {
  expect(shownWords('[voice] hello')).toBe('hello');
  expect(shownWords('Fix it\n\n(Page pg_a1: version 2)')).toBe('Fix it');
  expect(shownWords('Look\n(Picture marks: 1 here\n2 there)')).toBe('Look');
  expect(shownWords(INTERVIEW)).toBe(INTERVIEW_WORDS);
  expect(shownWords()).toBe('');
});

test('quotes are split from the own words', () => {
  expect(splitQuotes('> Nova: one\n>\n> Nova: two\n\nMine\n> not a quote')).toEqual({
    quotes: ['Nova: one', 'Nova: two'],
    rest: 'Mine\n> not a quote',
  });
  expect(splitQuotes('> only a quote')).toEqual({ quotes: ['only a quote'], rest: '' });
  expect(splitQuotes('plain')).toEqual({ quotes: [], rest: 'plain' });
});

test('only short suggestions with one post can go to X', () => {
  const post = 'https://x.com/sam/status/12';
  expect(canPostWords(`${post}\nNice`)).toBe(true);
  expect(canPostWords(post)).toBe(false);
  expect(canPostWords(`${post}\n${post}`)).toBe(false);
  expect(canPostFile('A joke', 'clip.mp4', false)).toBe(true);
  expect(canPostFile('A joke', 'clip.mp4', true)).toBe(false);
  expect(canPostFile('A joke', 'notes.pdf', false)).toBe(false);
});
