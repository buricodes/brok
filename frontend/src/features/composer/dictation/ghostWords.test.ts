import { expect, test } from 'vitest';
import { ghostOf, joined, NO_GHOST } from './ghostWords.ts';

const ALONE = { before: '', after: '' };
const idsOf = ({ words }: ReturnType<typeof ghostOf>) => words.map(({ id }) => id);

test('spoken words get a space on both sides', () => {
  expect(joined('new', { before: 'a', after: 'b' })).toBe('a new b');
  expect(joined('new', { before: 'a ', after: '' })).toBe('a new');
});

test('words that stay keep their place, so only new ones move', () => {
  const first = ghostOf(NO_GHOST, { said: 'hello there' }, ALONE);
  const second = ghostOf(first, { said: 'hello there nova', partial: 'nova' }, ALONE);
  expect(idsOf(second).slice(0, 2)).toEqual(idsOf(first));
  expect(second.words.map(({ isSoft }) => isSoft)).toEqual([false, false, true]);
});

test('after tidying only the changed words are new', () => {
  const heard = ghostOf(NO_GHOST, { said: 'hello their nova' }, ALONE);
  const tidied = ghostOf(heard, { said: 'Hello, there Nova.', changedFrom: 'hello their nova' }, ALONE);
  expect(idsOf(tidied).map((id, place) => id === idsOf(heard)[place])).toEqual([true, false, true]);
});
