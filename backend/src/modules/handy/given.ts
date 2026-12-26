import type { Reminder } from '../../../../shared/handyCards.ts';

const MOMENT = /^(\d{4}-\d\d-\d\dT\d\d:\d\d)(?::\d\d(?:\.\d+)?)?\s*(z|[+-]\d\d(?::?\d\d)?)?$/i;
const EXTENSION = /\s*(ext\.?|x)\s*\d+$/i;
const AREA_CODE = /^(\+?[\d\s()]{2,9}?)\s*\/\s*/;
const PHONE = /^\+?[\d\s().-]{5,24}$/;
const FEWEST_DIGITS = 3;
const MOST_DIGITS = 15;
const CLOCK = /^([01]?\d|2[0-3]):[0-5]\d$/;

export const short = (text: unknown, longest: number) =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, longest);

const twoDigits = (number: number) => String(number).padStart(2, '0');
const localMoment = (time: Date) =>
  `${time.getFullYear()}-${twoDigits(time.getMonth() + 1)}-${twoDigits(time.getDate())}T${twoDigits(time.getHours())}:${twoDigits(time.getMinutes())}`;

const wallTimeIn = (time: number, timeZone: string) => {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(time);
  return Date.parse(`${parts.replace(' ', 'T')}Z`);
};

function fromZone(moment: string, timeZone: string) {
  const wanted = Date.parse(`${moment}:00Z`);
  const guess = wanted - (wallTimeIn(wanted, timeZone) - wanted);
  return new Date(guess - (wallTimeIn(guess, timeZone) - wanted));
}

export function zoneIn(given: unknown) {
  const zone = short(given, 60);
  try {
    return zone && new Intl.DateTimeFormat('en-GB', { timeZone: zone }).resolvedOptions().timeZone;
  } catch {
    return '';
  }
}

function wholeOffset(offset: string) {
  const digits = offset.replace(/\D/g, '');
  return digits ? `${offset[0]}${digits.slice(0, 2)}:${digits.slice(2) || '00'}` : 'Z';
}

export function momentIn(given: unknown, zone = '') {
  const text = short(given, 40).replace(/^(\S{10}) /, '$1T');
  const [, moment, offset] = MOMENT.exec(text) ?? [];
  if (!moment) return undefined;
  const day = new Date(`${moment}:00Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 16) !== moment) return undefined;
  if (offset) {
    const time = new Date(`${moment}:00${wholeOffset(offset)}`);
    return Number.isNaN(time.getTime()) ? undefined : localMoment(time);
  }
  return zone ? localMoment(fromZone(moment, zone)) : moment;
}

export function phoneIn(given: unknown) {
  const phone = short(given, 60)
    .replace(EXTENSION, '')
    .replace(AREA_CODE, '$1 ')
    .replace(/^(\+[\d\s]+)\(0\)/, '$1');
  const digits = phone.replace(/\D/g, '').length;
  return PHONE.test(phone) && digits >= FEWEST_DIGITS && digits <= MOST_DIGITS ? phone : undefined;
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

export function reminderIn(given: unknown, zone = ''): Reminder | undefined {
  const { at, text } = (given ?? {}) as { at?: unknown; text?: unknown };
  const moment = momentIn(at, zone);
  const words = short(text, 200);
  return moment && words && new Date(moment).getTime() > Date.now() ? { at: moment, text: words } : undefined;
}
