import type { Watch, WatchCondition } from '@shared/watches.ts';
import type { Pace } from '@/components/watch/WatchChoices.tsx';
import { agoInWords, HOUR } from '@/lib/times.ts';

const CHANGED = 1;
const FAULTS: Record<string, string> = {
  signin: 'Needs you to sign in',
  lost: 'Cannot find that part',
  gone: 'The page is gone',
  blocked: 'The site says no',
  number: 'No number to read',
};
const USUAL: Record<number, string> = {
  5: 'Every 5 minutes',
  30: 'Every 30 minutes',
  1440: 'Every day',
};

export interface WatchStatus {
  text: string;
  tone?: 'changed' | 'wrong';
}

const countOfChanges = (amount: number) => `${amount} change${amount > 1 ? 's' : ''} today`;

export function statusOf(watch: Watch): WatchStatus {
  if (watch.busy) return { text: 'Looking' };
  if (!watch.on) return { text: 'Paused' };
  if (watch.fault) return { text: FAULTS[watch.fault.kind] ?? 'Cannot see it now', tone: 'wrong' };
  if (watch.last === CHANGED && Date.now() - watch.lastAt < HOUR)
    return { text: `Changed ${agoInWords(watch.lastAt)}`, tone: 'changed' };
  if (watch.today) return { text: countOfChanges(watch.today) };
  return { text: `Nothing new, ${agoInWords(watch.lastAt)}` };
}

export function todayInWords(watches: Watch[]) {
  const amount = watches.reduce((sum, watch) => sum + watch.today, 0);
  return amount ? countOfChanges(amount) : 'All quiet today';
}

export const pacesOf = ({ every, often }: Watch): Pace[] =>
  [...new Set([5, 30, 1440, every])]
    .sort((one, other) => one - other)
    .map(m => ({ m, say: m === every ? often.replace(/^e/, 'E') : (USUAL[m] ?? '') }));

export function conditionsOf({ cond, conds }: Watch): WatchCondition[] {
  if (!conds.some(({ is }) => is === cond.is)) return [cond, ...conds];
  return conds.map(other => (other.is === cond.is ? cond : other));
}

export const isLink = (text: string) =>
  /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(text) || /^https?:\/\/\S+$/i.test(text);
