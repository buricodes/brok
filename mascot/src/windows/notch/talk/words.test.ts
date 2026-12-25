import { expect, test } from 'vitest';
import { answerIn, forReading, forSpeech, isFinishedSentence, isGoodbye, lastSentenceEnd } from './words.ts';

test('only a short and clear answer counts as yes or no', () => {
  expect(answerIn('Yes, go ahead')).toBe('yes');
  expect(answerIn('ok')).toBe('yes');
  expect(answerIn('Yes, but don’t do it yet')).toBe('no');
  expect(answerIn('ok so what is on my list')).toBeNull();
  expect(answerIn('yes I think that the plan from last week was a good one after all')).toBeNull();
});

test('a turn ends early only after a finished sentence', () => {
  expect(isFinishedSentence('What is on my list?')).toBe(true);
  expect(isFinishedSentence('I went to the shop and.')).toBe(false);
  expect(isFinishedSentence('Hello there')).toBe(false);
});

test('goodbye ends the talk, a longer sentence does not', () => {
  expect(isGoodbye('Thanks, that’s all'.replace('’', "'"))).toBe(true);
  expect(isGoodbye('Stop the music please')).toBe(false);
});

test('a reply is spoken up to its last whole sentence', () => {
  const text = 'This is one whole sentence. And this is hal';
  expect(text.slice(0, lastSentenceEnd(text, 0))).toBe('This is one whole sentence. ');
  expect(lastSentenceEnd('Hi. And', 0)).toBe(0);
});

test('signs and code are not read aloud', () => {
  expect(forSpeech('**Done** 🎉\n- [the page](https://x.example)\n```js\ncode()\n```')).toBe('Done the page');
  expect(forReading('## Title\n**Bold**')).toBe('Title\nBold');
});
