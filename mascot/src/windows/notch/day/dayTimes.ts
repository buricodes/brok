import type { NotchDay } from '@shared/notch.ts';

const HOUR = 60;
const DAY = 24 * HOUR;
const USUAL_START = 7 * HOUR;
const EVENING = 20 * HOUR;
const LEAST_SHOWN = 13 * HOUR;
const LEAST_ACTIVE = 15;

export interface Shown {
  from: number;
  to: number;
}

const twoDigits = (number: number) => String(number).padStart(2, '0');

export function clockAt(minute: number) {
  const whole = Math.round(minute);
  return `${twoDigits(Math.floor(whole / HOUR) % 24)}:${twoDigits(whole % HOUR)}`;
}
export function lengthOf(minutes: number) {
  const whole = Math.round(minutes);
  if (whole < HOUR) return `${whole}m`;
  const rest = whole % HOUR;
  const hours = `${Math.floor(whole / HOUR)}h`;
  return rest ? `${hours} ${rest}m` : hours;
}
export const shareOf = (minute: number, { from, to }: Shown) => ((minute - from) / (to - from)) * 100;

export const hasDay = (day?: NotchDay | null): day is NotchDay =>
  !!day && day.on && day.active >= LEAST_ACTIVE;

export function shownHours({ first, now }: NotchDay): Shown {
  const start = first ?? USUAL_START;
  const startHour = Math.floor(start / HOUR) * HOUR;
  const from = start >= EVENING ? startHour - HOUR : Math.min(USUAL_START, startHour);
  const endHour = Math.ceil(((now ?? start) + HOUR / 2) / HOUR) * HOUR;
  return { from, to: Math.min(from + DAY, Math.max(from + LEAST_SHOWN, endHour)) };
}
