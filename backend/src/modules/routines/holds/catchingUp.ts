import type { Hold } from '../types.ts';

const missedWords = (missed: number) =>
  missed ? ` and ${missed} more ${missed === 1 ? 'run was' : 'runs were'} left out` : '';

export const catchUpWords = ({ since, missed, extra }: Hold) =>
  [
    `You can get in again. Since ${new Date(since).toLocaleString('en-GB')} this routine could not do its work${missedWords(missed)}. Do what was missed as well, in this one run.`,
    extra,
  ]
    .filter(Boolean)
    .join('\n\n');
