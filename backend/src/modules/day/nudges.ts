import { memory, save } from './repository.ts';
import { DAY_MS, HOUR_MS, MINUTE_MS } from './time.ts';
import type { NewNudge } from './types.ts';

const NUDGE_EVERY_MS = HOUR_MS;
const SHOWN_MS = 2 * MINUTE_MS;
export const SNOOZE_MINUTES = 20;

const endOfToday = () => new Date().setHours(23, 59, 0, 0);
const QUIET_UNTIL: Record<string, () => number> = {
  quiet_today: endOfToday,
  snooze: () => Date.now() + SNOOZE_MINUTES * MINUTE_MS,
  never: () => Date.now() + 365 * DAY_MS,
};

export function nudge(given: NewNudge) {
  const day = memory();
  const isTooSoon = day.lastNudge && Date.now() - day.lastNudge < NUDGE_EVERY_MS;
  if (day.nudgesOff || isTooSoon) return;
  day.lastNudge = Date.now();
  day.nudge = { id: `n${Date.now().toString(36)}`, at: Date.now(), ...given };
}

export function openNudge() {
  const last = memory().nudge;
  return last && Date.now() - last.at < SHOWN_MS ? last : null;
}

export function answerNudge(id: string, action: string) {
  const day = memory();
  if (day.nudge?.id !== id) return false;
  const { app } = day.nudge;
  if (app && Object.hasOwn(QUIET_UNTIL, action)) day.quiet[app] = QUIET_UNTIL[action]!();
  day.nudge = null;
  save();
  return true;
}
