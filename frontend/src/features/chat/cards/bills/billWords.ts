import type { Bill } from '@shared/foundMail.ts';

const DAY_MS = 86_400_000;
const SOON_DAYS = 14;
const CENTS = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

export const inMoney = (amount: number) => amount.toLocaleString('en-GB', CENTS);

export interface Sum {
  currency: string;
  amount: number;
}

export function sumsOf(bills: Bill[]) {
  const sums = new Map<string, number>();
  for (const { currency, amount } of bills) sums.set(currency, (sums.get(currency) ?? 0) + amount);
  return [...sums]
    .map(([currency, amount]): Sum => ({ currency, amount }))
    .sort((one, other) => other.amount - one.amount);
}

const noonOf = (time: number) => new Date(time).setHours(12, 0, 0, 0);
export const daysUntil = (due: string, now: number) =>
  Math.round((new Date(`${due}T12:00:00`).getTime() - noonOf(now)) / DAY_MS);

function dayInWords(due: string, now: number) {
  const date = new Date(`${due}T12:00:00`);
  const isThisSeason = Math.abs(daysUntil(due, now)) < 300;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(!isThisSeason && { year: 'numeric' }),
  });
}

export function dueWords(due: string | undefined, now: number, isNext: boolean) {
  if (!due) return '';
  const days = daysUntil(due, now);
  if (days < 0) return `Was due ${dayInWords(due, now)}`;
  if (days === 0) return 'Pay today';
  if (days === 1) return 'Pay tomorrow';
  return isNext && days <= SOON_DAYS ? `Pay in ${days} days` : `Pay by ${dayInWords(due, now)}`;
}

export const nextDue = (bills: Bill[], now: number) =>
  bills
    .map(({ due }) => due)
    .filter(due => due !== undefined)
    .filter(due => daysUntil(due, now) >= 0)
    .sort()[0];
