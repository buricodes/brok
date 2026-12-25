import type { RawSchedule } from '../types.ts';

type Written = Exclude<RawSchedule, string>;
interface Time {
  hour: number;
  minute: number;
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const HOUR = 60;
const DAY = 24 * HOUR;
const LEAST_MINUTES = 5;

function timeOf({ time, at: moment }: Written): Time {
  const [, hour = '9', minute = '0'] = String(time || moment || '09:00').match(/(\d{1,2}):(\d{2})/) || [];
  return { hour: Number(hour), minute: Number(minute) };
}
function dayNumber(day: string | number) {
  if (typeof day === 'number') return [day];
  const number = DAYS.indexOf(String(day).slice(0, 3).toLowerCase());
  return number < 0 ? [] : [number];
}
const daysOf = ({ days, weekdays }: Written) => (days || weekdays || []).flatMap(dayNumber).join(',');

function everySoOften({ everyMinutes }: Written, { hour, minute }: Time) {
  const minutes = Math.max(LEAST_MINUTES, Number(everyMinutes) || HOUR);
  if (minutes < HOUR) return `*/${minutes} * * * *`;
  if (minutes % HOUR === 0 && minutes < DAY) return `0 */${minutes / HOUR} * * *`;
  return `${minute} ${hour} * * *`;
}
function onceAt(moment?: string) {
  const time = new Date(moment!);
  if (!Number.isFinite(time.getTime())) return null;
  const local = new Date(time.getTime() - time.getTimezoneOffset() * 60_000);
  return `@once ${local.toISOString().slice(0, 16)}`;
}

export function toCron(schedule?: RawSchedule): string | null {
  if (!schedule) return null;
  if (typeof schedule === 'string') return schedule;
  const time = timeOf(schedule);
  const days = daysOf(schedule);
  const onDays = (otherwise: string) => `${time.minute} ${time.hour} * * ${days || otherwise}`;
  switch (schedule.type) {
    case 'cron':
      return schedule.expression || schedule.cron || null;
    case 'interval':
      return everySoOften(schedule, time);
    case 'once':
      return onceAt(schedule.at || schedule.date || schedule.when);
    case 'weekly':
    case 'weekdays':
    case 'days':
      return onDays('1-5');
    case 'daily':
      return onDays('*');
    default:
      return schedule.expression || null;
  }
}
