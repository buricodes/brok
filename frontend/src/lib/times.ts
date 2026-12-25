const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const clockOf = (time: number) =>
  new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export const isSameDay = (one: number, other: number) =>
  new Date(one).toDateString() === new Date(other).toDateString();

export const isToday = (time: number) => isSameDay(time, Date.now());
export const isTomorrow = (time: number) => isSameDay(time, Date.now() + DAY);

const weekday = (time: number) => new Date(time).toLocaleDateString('en-GB', { weekday: 'short' });
const date = (time: number) => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function momentInWords(time: number) {
  const now = Date.now();
  if (isSameDay(time, now)) return clockOf(time);
  if (isSameDay(time, now + DAY)) return `tomorrow ${clockOf(time)}`;
  if (isSameDay(time, now - DAY)) return `yesterday ${clockOf(time)}`;
  if (Math.abs(time - now) < 6 * DAY) return `${weekday(time)} ${clockOf(time)}`;
  return date(time);
}

export function dayInWords(time: number) {
  const now = Date.now();
  if (isSameDay(time, now)) return clockOf(time);
  return now - time < 6 * DAY ? `${weekday(time)} ${clockOf(time)}` : date(time);
}

export function agoInWords(time: number) {
  const minutes = Math.round((Date.now() - time) / MINUTE);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
  return `${Math.round(minutes / 1440)} d ago`;
}

export function lengthInWords(from: number, to: number) {
  const seconds = Math.max(1, Math.round((to - from) / 1000));
  return seconds < 90 ? `${seconds} seconds` : `${Math.round(seconds / 60)} minutes`;
}
