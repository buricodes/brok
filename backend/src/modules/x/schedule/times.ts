import { db, now } from '../../../lib/store.ts';
import * as Cards from '../cards.ts';

interface Slots {
  from: number;
  lastPosted?: number;
  taken: number[];
  gap: number;
}

const setting = (name: string, fallback: number) => Number(process.env[name]) || fallback;
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
export const UNDO_TIME = setting('BROK_X_WAIT', 10_000);
export const GAP = setting('BROK_X_GAP', 3 * MINUTE);
export const TICK = setting('BROK_X_TICK', 10_000);
export const NUMBERS_AFTER = setting('BROK_X_LOOK', HOUR);
export const MOST_A_DAY = 30;

export function countToday(agentId: string) {
  const posted = (db.agents[agentId]?.xLog || []).filter(entry => entry.at > now() - DAY).length;
  const planned = Cards.activeItems(agentId).filter(
    ({ item }) => Cards.isWaiting(item) && (item.at || 0) < now() + DAY,
  ).length;
  return posted + planned;
}

export function firstFreeSlot({ from, lastPosted = 0, taken, gap }: Slots) {
  let slot = Math.max(from, lastPosted + gap);
  for (const time of [...taken].sort((a, b) => a - b)) if (Math.abs(time - slot) < gap) slot = time + gap;
  return Math.round(slot);
}

export function nextSlot(agentId: string, from = now()) {
  const taken = Cards.activeItems(agentId)
    .filter(({ item }) => Cards.isWaiting(item))
    .map(({ item }) => item.at || now());
  return firstFreeSlot({ from, lastPosted: db.agents[agentId]?.xLast, taken, gap: GAP });
}
