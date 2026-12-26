import { beforeEach, expect, test, vi } from 'vitest';
import { MessageField } from '../field/MessageField.ts';
import { askedEmoji, findEmojis } from './emojis.ts';
import { EmojiSearch } from './EmojiSearch.ts';

let box: HTMLTextAreaElement;
let search: EmojiSearch;
const onPicked = vi.fn();

beforeEach(() => {
  onPicked.mockReset();
  box = document.createElement('textarea');
  document.body.replaceChildren(box);
  box.focus();
  const field = new MessageField(box);
  search = new EmojiSearch(() => field, onPicked);
});

function type(words: string, caret = words.length) {
  box.value = words;
  box.setSelectionRange(caret, caret);
  search.look();
}
const names = () => search.state.found.map(({ name }) => name);

test.each([
  [':', ''],
  ['Fancy a :Cof', 'cof'],
  [':thank y', 'thank y'],
  ['note: done', null],
  ['at 10:30', null],
  ['https://x', null],
  [': coffee', null],
])('%s asks for %s', (words, asked) => expect(askedEmoji(words)).toBe(asked));

test('names that start with the letters come first, at most five', () => {
  expect(findEmojis('co').map(({ name }) => name)).toEqual(['cool', 'computer', 'coffee', 'cookie']);
  expect(findEmojis('')).toHaveLength(5);
  expect(findEmojis('zebra')).toEqual([]);
});

test('Enter puts the emoji where the letters were, also in the middle', () => {
  type('Fancy a :coffee later', 'Fancy a :coffee'.length);
  expect(search.press({ key: 'Enter' })).toBe(true);
  expect(box.value).toBe('Fancy a ☕  later');
  expect(onPicked).toHaveBeenCalledOnce();
  expect(names()).toEqual([]);
});

test('the arrows go round', () => {
  type(':co');
  search.press({ key: 'ArrowUp' });
  search.press({ key: 'Tab' });
  expect(box.value).toBe('🍪 ');
});

test('Enter still sends a smiley like :D', () => {
  type('Great :D');
  expect(search.press({ key: 'Enter' })).toBe(false);
});

test('Escape closes the list until the next colon', () => {
  type(':co');
  expect(search.press({ key: 'Escape' })).toBe(true);
  type(':cof');
  expect(names()).toEqual([]);
  type('');
  type(':cof');
  expect(names()).toEqual(['coffee']);
});
