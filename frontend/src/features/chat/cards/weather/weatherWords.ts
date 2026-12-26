import type { Sky, WeatherDay } from '@shared/handyCards.ts';

const SKIES: Record<Sky, string> = {
  sun: 'Sunny',
  cloud: 'Cloudy, dry',
  fog: 'Fog',
  rain: 'Rain',
  snow: 'Snow',
  storm: 'Thunder',
};
const [SUN_UP, SUN_DOWN] = [7, 18];

const dayOf = (date: string) => new Date(`${date}T12:00`);

export const skyAt = (sky: Sky, hour: number) =>
  sky === 'sun' && (hour < SUN_UP || hour > SUN_DOWN) ? 'Clear' : SKIES[sky];

export function dayName({ date }: WeatherDay, now: number, length: 'short' | 'long' = 'short') {
  const day = dayOf(date);
  if (day.toDateString() === new Date(now).toDateString()) return 'Today';
  return day.toLocaleDateString('en-GB', { weekday: length });
}
export const daySpoken = (day: WeatherDay, now: number) =>
  `${dayName(day, now, 'long')}, ${SKIES[day.sky]}, ${day.low} to ${day.high} degrees`;
