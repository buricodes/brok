const HOUR_MS = 3600_000;
const FIRST_HOUR = 9;
const LAST_HOUR = 21;

const given = process.env;

export const REMIND_AFTER_MS = Number(given.BROK_ASKAGAIN_MS) || 4 * HOUR_MS;
export const DAILY_MS = Number(given.BROK_ASKAGAIN_DAY) || 24 * HOUR_MS;
export const UNDO_MS = Number(given.BROK_ASKAGAIN_GRACE) || 6000;
export const LOOK_EVERY_MS = Number(given.BROK_ASKAGAIN_TICK) || 60_000;
export const TRY_AGAIN_MS = 30 * 60_000;
export const CARRY_ON_MS = 8000;

export const isRehearsal = () => !!process.env.BROK_ASKAGAIN_MS;
export function isDaytime() {
  const hour = new Date().getHours();
  return hour >= FIRST_HOUR && hour < LAST_HOUR;
}
