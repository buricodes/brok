import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { CronExpressionParser }: typeof import('cron-parser') = require('cron-parser');
const cronstrue: { toString: (schedule: string) => string } = require('cronstrue');

export const MORNING = '@morning';
export const WEBHOOK = '@webhook';
const ONCE = /^@once\s+(\d{4}-\d{2}-\d{2}[T ]\d{1,2}:\d{2})$/;
const EMAIL = /^@email(?:\s+(\S+@\S+))?$/;
const ONCE_WORDS: Intl.DateTimeFormatOptions = {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
};

export const isOnce = (schedule: string) => ONCE.test(schedule);
export const isEmail = (schedule: string) => EMAIL.test(schedule);
export const isEventful = (schedule: string) => schedule === WEBHOOK || isEmail(schedule);
export const isSpecial = (schedule: string) =>
  schedule === MORNING || isEventful(schedule) || isOnce(schedule);
export const inboxOf = (schedule: string) => schedule.match(EMAIL)?.[1];

export function onceAt(schedule: string) {
  const [, moment] = String(schedule).match(ONCE) || [];
  if (!moment) return undefined;
  const time = new Date(moment.replace(' ', 'T')).getTime();
  return Number.isFinite(time) ? time : undefined;
}

export const nextAfter = (schedule: string, currentDate: Date) =>
  CronExpressionParser.parse(schedule, { currentDate }).next().getTime();

export function nextRun(schedule: string, tz?: string): number | undefined {
  if (isOnce(schedule)) {
    const time = onceAt(schedule);
    return time! > Date.now() ? time : undefined;
  }
  if (isSpecial(schedule)) return undefined;
  try {
    return CronExpressionParser.parse(schedule, tz ? { tz } : {})
      .next()
      .getTime();
  } catch {
    return undefined;
  }
}

export const valid = (schedule: string) =>
  schedule === MORNING ||
  isEventful(schedule) ||
  onceAt(schedule) !== undefined ||
  nextRun(schedule) !== undefined;

export function describe(schedule: string) {
  if (schedule === MORNING) return 'When you first open your Mac each morning';
  if (isOnce(schedule)) return `Once, ${new Date(onceAt(schedule)!).toLocaleString('en-GB', ONCE_WORDS)}`;
  if (schedule === WEBHOOK) return 'When its web link is called';
  if (isEmail(schedule)) {
    const inbox = inboxOf(schedule);
    return inbox ? `When new email arrives at ${inbox}` : 'When new email arrives';
  }
  try {
    return cronstrue.toString(schedule);
  } catch {
    return schedule;
  }
}
