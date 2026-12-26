import type { TeamPart, TeamWork } from '@shared/postedCards.ts';
import { counted } from '@/lib/counted.ts';

export const isReady = ({ parts }: TeamWork) => parts.every(({ isDone }) => isDone);
export const mayGoAhead = ({ parts }: TeamWork) =>
  parts.some(({ isDone }) => isDone) && !parts.some(({ isDone, isWorking }) => isWorking && !isDone);

export function doingInWords({ doing, job, isWorking, isDone }: TeamPart) {
  if (isDone) return doing || `${job}: done`;
  if (isWorking) return doing || job;
  return doing ? `Paused: ${doing}` : `${job}, not started yet`;
}

export function waitInWords({ parts }: TeamWork, nameOf: (bot: string) => string) {
  const names = [...new Set(parts.flatMap(({ bot, isDone }) => (isDone ? [] : nameOf(bot))))];
  return names.length > 1
    ? `${counted(names.length, 'Bot is', 'Bots are')} on it`
    : `Waiting for ${names[0]}`;
}

export function moneyInWords(amount: number, currency?: string) {
  const options: Intl.NumberFormatOptions = { maximumFractionDigits: Number.isInteger(amount) ? 0 : 2 };
  return amount.toLocaleString('en-GB', currency ? { ...options, style: 'currency', currency } : options);
}

export function limitInWords(amount: number, { limit, currency }: TeamWork) {
  if (!limit) return '';
  const over = amount - limit;
  return over > 0 ? `${moneyInWords(over, currency)} over your limit` : `of ${moneyInWords(limit, currency)}`;
}

export const planInWords = ({ title, parts }: TeamWork) =>
  [title, ...parts.flatMap(part => part.title ?? part.words ?? part.doing).filter(Boolean)].join('. ');
