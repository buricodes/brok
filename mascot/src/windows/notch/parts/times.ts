const SECOND = 1000;
const MINUTE = 60 * SECOND;
const DAY_MINUTES = 1440;

const timeOf = (date: Date) => date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export function elapsedSince(from: number, now: number) {
  const seconds = Math.max(0, Math.round((now - from) / SECOND));
  const minutes = Math.floor(seconds / 60);
  if (seconds < 60) return `${seconds}s`;
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
export function howLongAgo(at: number, now: number) {
  const minutes = Math.round((now - at) / MINUTE);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < DAY_MINUTES) return `${Math.round(minutes / 60)} h ago`;
  if (minutes < 2 * DAY_MINUTES) return 'yesterday';
  return `${Math.round(minutes / DAY_MINUTES)} days ago`;
}
export function clockOf(at: number, now: number) {
  const date = new Date(at);
  if (new Date(now).toDateString() === date.toDateString()) return timeOf(date);
  return `${date.toLocaleDateString('en-GB', { weekday: 'short' })} ${timeOf(date)}`;
}
export const minutesUntil = (at: number, now: number) => Math.max(1, Math.round((at - now) / MINUTE));
