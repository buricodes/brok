import type { Sky, Weather, WeatherDay } from '@shared/handyCards.ts';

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

export const todayIn = ({ offset }: Weather, now: number) =>
  new Date(now + offset * 1000).toISOString().slice(0, 10);

export const skyAt = (sky: Sky, hour: number) =>
  sky === 'sun' && (hour < SUN_UP || hour > SUN_DOWN) ? 'Clear' : SKIES[sky];

export function dayName({ date }: WeatherDay, today: string, length: 'short' | 'long' = 'short') {
  if (date === today) return 'Today';
  return dayOf(date).toLocaleDateString('en-GB', { weekday: length });
}
export const daySpoken = (day: WeatherDay, today: string) =>
  `${dayName(day, today, 'long')}, ${SKIES[day.sky]}, ${day.low} to ${day.high} degrees`;
