import type { SpaceFile } from '@shared/postedCards.ts';
import { DAY, isSameDay, isToday } from '@/lib/times.ts';

const GB = 1024 ** 3;
const MB = 1024 ** 2;
const LONG_AGO = 30 * DAY;
const LATELY = 7 * DAY;

export const sizeOf = (files: SpaceFile[]) => files.reduce((sum, { size }) => sum + size, 0);
export const roomInWords = (size: number) =>
  size < GB ? `${Math.max(1, Math.round(size / MB))} MB` : `${(size / GB).toFixed(1)} GB`;

export const fromLongAgo = (files: SpaceFile[], now: number) =>
  files.filter(({ madeAt }) => now - madeAt > LONG_AGO).length;

export function ageInWords(madeAt: number, now: number) {
  if (isToday(madeAt)) return 'today';
  if (isSameDay(madeAt, now - DAY)) return 'yesterday';
  const day = new Date(madeAt);
  if (now - madeAt < LATELY) return `${day.toLocaleDateString('en-GB', { weekday: 'long' })}`;
  const isThisYear = day.getFullYear() === new Date(now).getFullYear();
  return `${day.toLocaleDateString('en-GB', { month: 'long', ...(!isThisYear && { year: 'numeric' }) })}`;
}

export function adviceFor(chosen: SpaceFile[], now: number) {
  const isNew = chosen.some(({ madeAt }) => now - madeAt < LATELY);
  return isNew
    ? 'Some of these were from this week, I would keep them.'
    : 'You can still take them back from there.';
}
