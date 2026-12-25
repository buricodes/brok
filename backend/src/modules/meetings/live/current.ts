import { now } from '../../../lib/store.ts';
import { changed } from '../changes.ts';
import type { LiveMeeting } from '../types.ts';

const TELL_AFTER_MS = 200;
const NOTCH_FRESH_MS = 5000;

let live: LiveMeeting | null = null;
let telling: NodeJS.Timeout | null = null;
let notchSeenAt = 0;

export const current = () => live;
export const isCurrent = (given: LiveMeeting) => live === given;
export const setCurrent = (given: LiveMeeting | null) => {
  live = given;
};

export function getCurrent() {
  if (!live) throw new Error('No meeting is running');
  return live;
}

export const sawNotch = () => {
  notchSeenAt = Date.now();
};
export const isNotchThere = () => Date.now() - notchSeenAt < NOTCH_FRESH_MS;

export function tellSoon() {
  telling ??= setTimeout(() => {
    telling = null;
    changed();
  }, TELL_AFTER_MS);
}

export function silentFor() {
  if (!live || live.paused) return 0;
  const { mic, call } = live.hears;
  return mic === false && !call ? 0 : now() - live.audioAt;
}
