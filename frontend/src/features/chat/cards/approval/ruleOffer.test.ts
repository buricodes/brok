import { expect, test } from 'vitest';
import type { RuleOffer } from '@shared/approval.ts';
import { firstChoice, ruleInWords, turn } from './ruleOffer.ts';

const offer: RuleOffer = {
  what: [{ text: 'read notes' }, { text: 'read everything', only: 'ask' }],
  how: ['free', 'ask', 'never'],
};

test('a wide rule that has to ask never turns into one that does not', () => {
  const wide = turn(offer, firstChoice(offer), 'what');
  expect(wide).toEqual({ who: 0, what: 1, how: 'ask' });
  expect(turn(offer, wide, 'how')).toEqual({ who: 0, what: 0, how: 'never' });
});

test('a choice that has no fitting time is skipped', () => {
  const free: RuleOffer = { ...offer, how: ['free', 'never'] };
  expect(turn(free, firstChoice(free), 'what')).toEqual({ who: 0, what: 0, how: 'free' });
});

test('a rule reads as a sentence', () => {
  expect(ruleInWords({ who: 'Nova', does: 'read notes', how: 'never' })).toBe('Nova may never read notes.');
  expect(ruleInWords({ who: 'Nova', does: 'read notes', how: 'ask' })).toBe(
    'Nova may read notes only after asking me.',
  );
});
