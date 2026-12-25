import { expect, test } from 'vitest';
import { emptyWeek } from '../desk/state.ts';
import { suggested, TOPICS } from '../testing.tsx';
import { chosenTopics, footOf, namesTogether, piecesOf, quoteOf } from './words.ts';

const TEXT = 'Meetings, then orders by email';

test('every word is kept when the topics are marked', () => {
  const pieces = piecesOf(TEXT, TOPICS);
  expect(pieces.map(piece => piece.text).join('')).toBe(TEXT);
  expect(pieces.flatMap(piece => piece.topic?.id ?? [])).toEqual(['prep', 'quill']);
});

test('a topic that was switched off stays off although its words are there', () => {
  const week = { ...emptyWeek(), text: TEXT, off: ['prep'] };
  expect(chosenTopics({ week, topics: TOPICS }).map(topic => topic.id)).toEqual(['quill']);
});

test('only words that were really said are quoted', () => {
  const bots = [suggested('a', { because: 'orders by email' }), suggested('b', { because: 'never said' })];
  const pieces = quoteOf({ text: TEXT }, bots);
  expect(pieces.map(piece => piece.text)).toEqual(['Meetings, then ', 'orders by email', '']);
  expect(quoteOf({ text: TEXT }, [suggested('c')])).toEqual([]);
});

test('the button says what happens next', () => {
  const week = { ...emptyWeek(), text: 'something vague here' };
  expect(footOf(week, 0, true)[1]).toBe('Find someone');
  expect(footOf(week, 0, false)[1]).toBe('Start with Brok');
  expect(footOf(week, 1, false)[1]).toBe('Meet it');
  expect(footOf({ ...week, note: 'Try once more' }, 0, true)).toEqual(['Try once more', 'Try again']);
});

test('names read like a sentence', () => {
  expect(namesTogether(['Quill', 'Prep', 'Nova'])).toBe('Quill, Prep and Nova');
});
