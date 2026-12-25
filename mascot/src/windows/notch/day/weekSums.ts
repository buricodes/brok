import type { WeekDay, WeekOfDays } from '@shared/day.ts';
import { DAY_COLORS, DAY_NAMES } from './categories.ts';
import { lengthOf } from './dayTimes.ts';

const SHOWN = ['build', 'watch', 'talk'];
export const WEEK_KINDS = [...SHOWN, 'rest'];
const LEAST_TOP = 600;

export const weekColor = (kind: string) => (kind === 'rest' ? DAY_COLORS.other : DAY_COLORS[kind]);
export const weekName = (kind: string) => (kind === 'rest' ? 'Everything else' : (DAY_NAMES[kind] ?? kind));

const sum = (numbers: number[]) => numbers.reduce((total, each) => total + each, 0);

export function minutesOf({ byCat }: WeekDay, kind: string) {
  if (kind !== 'rest') return byCat[kind] ?? 0;
  const others = Object.entries(byCat).filter(([each]) => !SHOWN.includes(each) && each !== 'away');
  return sum(others.map(([, minutes]) => minutes));
}
export const totalOf = (day: WeekDay) => sum(WEEK_KINDS.map(kind => minutesOf(day, kind)));
export const weekTop = (days: WeekDay[]) => Math.max(LEAST_TOP, ...days.map(totalOf));
export const weekFocus = (days: WeekDay[]) => sum(days.map(({ focus }) => focus));
export const weekMinutes = (days: WeekDay[], kind: string) => sum(days.map(day => minutesOf(day, kind)));

export function shortDay(date: string) {
  return new Date(`${date}T12:00`).toLocaleDateString('en-GB', { weekday: 'short' });
}
export const hoursOf = (minutes: number) => (minutes >= 60 ? `${Math.round(minutes / 60)}h` : `${minutes}m`);

export function bestDay({ best }: WeekOfDays, today: string) {
  if (!best?.focus) return null;
  const name = new Date(`${best.date}T12:00`).toLocaleDateString('en-GB', { weekday: 'long' });
  return { name: best.date === today ? 'Today' : name, focus: lengthOf(best.focus) };
}
