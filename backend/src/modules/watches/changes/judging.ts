import { differ } from './differences.ts';
import { numberIn } from './numbers.ts';
import type { Condition, Item, Verdict } from '../types.ts';

interface Judged {
  cond: Condition;
  seen: { text?: string; keys?: string[]; met?: boolean };
  noisy?: string[];
}

const BIG_CHANGE = 120;
export const NEEDS_VALUE = ['below', 'above', 'has', 'lacks'];
export const CONDS = ['any', 'big', 'lower', 'higher', 'below', 'above', 'has', 'lacks', 'new'];

function holds({ is, value }: Condition, text: string) {
  const number = numberIn(text);
  const hasWords = text.toLowerCase().includes(String(value ?? '').toLowerCase());
  if (is === 'below') return number !== null && number < Number(value);
  if (is === 'above') return number !== null && number > Number(value);
  if (is === 'has') return hasWords;
  return is === 'lacks' && !hasWords;
}

function judgeList(items: Item[], known: string[]): Verdict {
  const keys = new Set(known);
  const fresh = items.filter(({ key }) => !keys.has(key));
  const isNew = fresh.length > 0;
  return { moved: isNew, tell: isNew, added: fresh.map(({ text }) => text), gone: [], met: false };
}

function judgeNumber(is: string, from: string, to: string) {
  const before = numberIn(from);
  const after = numberIn(to);
  const isBlind = after === null;
  if (before === null || after === null) return { blind: isBlind, tell: false };
  return { blind: isBlind, tell: is === 'lower' ? after < before : after > before };
}

export function judge({ cond, seen, noisy }: Judged, now: { text: string; items?: Item[] | null }): Verdict {
  if (now.items && (cond.is === 'new' || !seen.text)) return judgeList(now.items, seen.keys || []);
  const { gone, added } = differ(seen.text || '', now.text, noisy);
  const change = { gone, added, moved: gone.length + added.length > 0 };
  if (NEEDS_VALUE.includes(cond.is)) {
    const met = holds(cond, now.text);
    return { ...change, met, tell: met && !seen.met };
  }
  if (cond.is === 'lower' || cond.is === 'higher')
    return { ...change, met: false, ...judgeNumber(cond.is, seen.text || '', now.text) };
  const isBig = [...gone, ...added].join('').length >= BIG_CHANGE;
  return { ...change, met: false, tell: change.moved && (cond.is !== 'big' || isBig) };
}

export const starts = (cond: Condition, text: string) =>
  NEEDS_VALUE.includes(cond.is) ? holds(cond, text) : false;
