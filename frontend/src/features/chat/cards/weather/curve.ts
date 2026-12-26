import type { WeatherHour } from '@shared/handyCards.ts';

export const WIDTH = 440;
export const HEIGHT = 112;
export const GROUND = 92;
const [TOP, BOTTOM, SIDE] = [14, 72, 12];
const LAST = 23;
const LEAST_SPAN = 6;
const [RAIN_LEAST, RAIN_MOST, HEAVY] = [5, 18, 4];

export const acrossOf = (hour: number) => SIDE + (hour * (WIDTH - 2 * SIDE)) / LAST;
export const hourAt = (share: number) =>
  Math.max(0, Math.min(LAST, Math.round(((share * WIDTH - SIDE) * LAST) / (WIDTH - 2 * SIDE))));

export function heightsOf(hours: WeatherHour[]) {
  const temperatures = hours.map(({ temperature }) => temperature);
  const [low, high] = [Math.min(...temperatures), Math.max(...temperatures)];
  const span = Math.max(LEAST_SPAN, high - low);
  return temperatures.map(temperature => BOTTOM - ((temperature - low) / span) * (BOTTOM - TOP));
}

export function lineOf(heights: number[]) {
  const last = heights.length - 1;
  const at = (hour: number) => {
    const place = Math.max(0, Math.min(last, hour));
    return { x: acrossOf(place), y: heights[place] ?? GROUND };
  };
  return heights
    .map((y, hour) => {
      const x = acrossOf(hour);
      if (!hour) return `M${x} ${y}`;
      const [before, from, after] = [at(hour - 2), at(hour - 1), at(hour + 1)];
      const leaving = `${from.x + (x - before.x) / 6} ${from.y + (y - before.y) / 6}`;
      const arriving = `${x - (after.x - from.x) / 6} ${y - (after.y - from.y) / 6}`;
      return `C${leaving} ${arriving} ${x} ${y}`;
    })
    .join('');
}

export const rainOf = (hours: WeatherHour[]) =>
  hours.flatMap(({ rain }, hour) => {
    if (!rain) return [];
    const length = RAIN_LEAST + (RAIN_MOST - RAIN_LEAST) * Math.min(1, rain / HEAVY);
    return { hour, d: `M${acrossOf(hour)} ${GROUND}v${-length}` };
  });
