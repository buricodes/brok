import type { RuleOffer } from '@shared/approval.ts';
import type { RuleLevel } from '@shared/rules.ts';

export interface RuleChoice {
  who: number;
  what: number;
  how: RuleLevel;
}
export type RulePart = keyof RuleChoice;

export const HOW_WORDS: Record<RuleLevel, string> = {
  free: 'without asking me',
  ask: 'only after asking me',
  never: 'never',
};

export const ruleInWords = ({ who, does, how }: { who: string; does: string; how: RuleLevel }) =>
  how === 'never' ? `${who} may never ${does}.` : `${who} may ${does} ${HOW_WORDS[how]}.`;

export const firstChoice = ({ how }: RuleOffer): RuleChoice => ({ who: 0, what: 0, how: how[0] ?? 'ask' });

const after = <Item>(list: Item[], place: number) => (place + 1) % list.length;

function turnHow({ how, what }: RuleOffer, choice: RuleChoice): RuleChoice {
  const next = how[after(how, how.indexOf(choice.how))] ?? choice.how;
  const only = what[choice.what]?.only;
  return { ...choice, how: next, what: only && only !== next ? 0 : choice.what };
}

function turnWhat({ how, what }: RuleOffer, choice: RuleChoice): RuleChoice {
  const next = after(what, choice.what);
  const only = what[next]?.only;
  if (!only || only === choice.how) return { ...choice, what: next };
  return how.includes(only) ? { ...choice, what: next, how: only } : { ...choice, what: after(what, next) };
}

export function turn(offer: RuleOffer, choice: RuleChoice, part: RulePart): RuleChoice {
  if (part === 'who') return { ...choice, who: 1 - choice.who };
  return part === 'how' ? turnHow(offer, choice) : turnWhat(offer, choice);
}
