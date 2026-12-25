import type { Level, Rule } from '../types.ts';

const STRICTNESS = { free: 0, ask: 1, never: 2 };

export const LEVELS: Level[] = ['free', 'ask', 'never'];
export const checkLevel = (level: Level) => {
  if (!LEVELS.includes(level)) throw new Error('Choose without asking, after asking, or never.');
};
export const strictest = (rules: Rule[]) =>
  rules.reduce<Rule | null>(
    (strict, rule) => (!strict || STRICTNESS[rule.level] > STRICTNESS[strict.level] ? rule : strict),
    null,
  );
