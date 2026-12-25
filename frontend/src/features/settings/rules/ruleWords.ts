import type { Rule } from '@shared/rules.ts';

const COMPARED = 60;

function dayOf(at: number) {
  const day = new Date(at);
  if (day.toDateString() === new Date().toDateString()) return 'today';
  return day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}

function timesUsed(uses: number) {
  if (uses === 1) return 'once';
  return uses === 2 ? 'twice' : `${uses.toLocaleString('en-GB')} times`;
}

export function historyOf({ uses, lastAt, at, from }: Rule) {
  if (uses) return `Used ${timesUsed(uses)}, last ${dayOf(lastAt)}`;
  if (at) return `Made ${dayOf(at)}, ${from === 'words' ? 'in your words' : 'from a request'}`;
  return 'Made from “Always allow”';
}

export const listOfNames = (names: string[]) =>
  names.length > 2 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join(' and ');

export function wordsOfRule({ does, words }: Rule) {
  const own = words.replace(/^(Allowed without asking|Ask first): /, '');
  const saysItAll = !!words && own.startsWith(does.replace(/…$/, '').slice(0, COMPARED));
  return saysItAll ? { title: own, quote: '' } : { title: does, quote: words && `“${words}”` };
}
