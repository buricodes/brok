export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
export const DAY_STARTS_HOUR = 4;

export const twoDigits = (value: number) => String(value).padStart(2, '0');
const dateText = (date: Date) =>
  `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;

export const dayOf = (time: number) => dateText(new Date(time - DAY_STARTS_HOUR * HOUR_MS));
export const today = () => dayOf(Date.now());

export function midnightOf(day: string) {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  return new Date(year, month - 1, date).getTime();
}

export const roundToTenth = (value: number) => Math.round(value * 10) / 10;
export const roundedSpan = ({ start, end }: { start: number; end: number }) => ({
  start: roundToTenth(start),
  end: roundToTenth(end),
});
export function clockText(exactMinutes: number) {
  const minutes = Math.round(exactMinutes);
  return `${twoDigits(Math.floor(minutes / 60) % 24)}:${twoDigits(minutes % 60)}`;
}

export function durationText(exactMinutes: number) {
  const minutes = Math.round(exactMinutes);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}
