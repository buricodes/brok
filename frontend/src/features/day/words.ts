const HOUR_MS = 3600_000;
const DAY_STARTS_AT = 4;

export const twoDigits = (number: number) => String(number).padStart(2, '0');

export function clock(minute: number) {
  const whole = Math.round(minute);
  return `${twoDigits(Math.floor(whole / 60) % 24)}:${twoDigits(whole % 60)}`;
}

export function length(minutes: number) {
  const whole = Math.round(minutes);
  if (whole < 60) return `${whole}m`;
  const rest = whole % 60;
  return rest ? `${Math.floor(whole / 60)}h ${rest}m` : `${Math.floor(whole / 60)}h`;
}

export const signed = (minutes: number) => `${minutes > 0 ? '+' : '−'}${length(Math.abs(minutes))}`;

const written = (date: Date) =>
  `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;

function dateOf(day: string, later = 0) {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(year, month - 1, date + later);
}

export const today = () => written(new Date(Date.now() - DAY_STARTS_AT * HOUR_MS));
export const daysLater = (day: string, count: number) => written(dateOf(day, count));

export const longDate = (day: string) =>
  dateOf(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDay = (day: string) => dateOf(day).toLocaleDateString('en-GB', { weekday: 'short' });
export const dayName = (day: string) => (day === today() ? 'Today' : shortDay(day));
export const shortDate = (day: string) =>
  new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const sinceDate = (day: string) =>
  new Date(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
export const timeOf = (at: number) =>
  new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
