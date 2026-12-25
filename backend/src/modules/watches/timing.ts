export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
const HOUR = 60;
const DAY = 24 * HOUR;
const SLOWEST = 7 * DAY;
const USUAL = 30;
const OFFERED = [5, USUAL, DAY];
export const LEAST_MINUTES = Number(process.env.BROK_WATCH_LEAST || 5);
export const AGAIN_MS = Number(process.env.BROK_WATCH_AGAIN || 12_000);
export const TICK_MS = Number(process.env.BROK_WATCH_TICK || 10_000);

export const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const minutes = (wish: unknown) =>
  Math.round(Math.min(SLOWEST, Math.max(LEAST_MINUTES, Number(wish) || USUAL)) * 100) / 100;

const everyMany = (count: number, unit: string) =>
  count === 1 ? `every ${unit}` : `every ${count} ${unit}s`;

export function sayEvery(every: number) {
  if (every % DAY === 0) return everyMany(every / DAY, 'day');
  if (every % HOUR === 0) return everyMany(every / HOUR, 'hour');
  return `every ${every} minutes`;
}

export const paces = (every: number) =>
  [...new Set([...OFFERED, every])]
    .sort((one, other) => one - other)
    .map(pace => ({ m: pace, say: sayEvery(pace).replace(/^e/, 'E') }));
