import type { Reminder } from '../../../../shared/handyCards.ts';

const MOMENT = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/;
const PHONE = /^\+?[\d\s()./-]{5,24}$/;
const CLOCK = /^([01]?\d|2[0-3]):[0-5]\d$/;

export const short = (text: unknown, longest: number) =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, longest);

export function momentIn(text: unknown) {
  const moment = String(text ?? '')
    .trim()
    .replace(' ', 'T')
    .slice(0, 16);
  return MOMENT.test(moment) && !Number.isNaN(new Date(moment).getTime()) ? moment : undefined;
}

export function phoneIn(text: unknown) {
  const phone = short(text, 24);
  return PHONE.test(phone) ? phone : undefined;
}

export function clockIn(text: unknown) {
  const clock = short(text, 5);
  return CLOCK.test(clock) ? clock.padStart(5, '0') : undefined;
}

export function linkIn(text: unknown) {
  try {
    const link = new URL(String(text ?? ''));
    return /^https?:$/.test(link.protocol) ? link.href : undefined;
  } catch {
    return undefined;
  }
}

export function reminderIn(given: unknown): Reminder | undefined {
  const { at, text } = (given ?? {}) as { at?: unknown; text?: unknown };
  const moment = momentIn(at);
  const words = short(text, 200);
  return moment && words && new Date(moment).getTime() > Date.now() ? { at: moment, text: words } : undefined;
}
