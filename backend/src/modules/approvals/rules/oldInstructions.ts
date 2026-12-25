import { now, rid } from '../../../lib/store.ts';
import { allRules, oldInstructions, saveRules } from './repository.ts';
import { shorten } from './wording.ts';
import type { Level, Rule } from '../types.ts';

const DOES_LENGTH = 160;
const WORDS_LENGTH = 380;

const asRule = (instruction: string, level: Level): Rule => ({
  id: rid('rule_'),
  bots: [],
  does: shorten(instruction, DOES_LENGTH),
  level,
  m: { words: true, groups: ['commands', 'files', 'apps'], reads: false },
  words: `${level === 'free' ? 'Allowed without asking' : 'Ask first'}: ${shorten(instruction, WORDS_LENGTH)}`,
  from: 'request',
  at: now(),
  uses: 0,
  lastAt: 0,
});
const asRules = (instructions: string[] | undefined, level: Level) =>
  (instructions || [])
    .filter(instruction => String(instruction).trim())
    .map(instruction => asRule(instruction, level));

export function moveOldInstructions() {
  const review = oldInstructions();
  if (!review?.allowInstructions?.length && !review?.blockInstructions?.length) return;
  allRules().push(...asRules(review.allowInstructions, 'free'), ...asRules(review.blockInstructions, 'ask'));
  review.allowInstructions = [];
  review.blockInstructions = [];
  saveRules();
}
