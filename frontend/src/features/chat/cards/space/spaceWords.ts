import type { SpaceFile } from '@shared/postedCards.ts';
import { DAY, isSameDay, isToday } from '@/lib/times.ts';

const GB = 1024 ** 3;
const MB = 1024 ** 2;
const LONG_AGO = 30 * DAY;
const LATELY = 7 * DAY;

export const sizeOf = (files: SpaceFile[]) => files.reduce((sum, { size }) => sum + size, 0);
export const roomInWords = (size: number) =>
  size < GB ? `${Math.max(1, Math.round(size / MB))} MB` : `${(size / GB).toFixed(1)} GB`;

export const longUnopened = (files: SpaceFile[], now: number) =>
  files.filter(({ usedAt }) => now - usedAt > LONG_AGO).length;

export function usedInWords(usedAt: number, now: number) {
  if (isToday(usedAt)) return 'today';
  if (isSameDay(usedAt, now - DAY)) return 'yesterday';
  const day = new Date(usedAt);
  if (now - usedAt < LATELY) return `on ${day.toLocaleDateString('en-GB', { weekday: 'long' })}`;
  const isThisYear = day.getFullYear() === new Date(now).getFullYear();
  return `in ${day.toLocaleDateString('en-GB', { month: 'long', ...(!isThisYear && { year: 'numeric' }) })}`;
}

export function adviceFor(chosen: SpaceFile[], now: number) {
  const isInUse = chosen.some(({ usedAt }) => now - usedAt < LATELY);
  return isInUse
    ? 'Some of these were opened this week, I would keep them.'
    : 'You can still take them back from there.';
}
