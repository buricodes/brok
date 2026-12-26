import { db, now, save } from '../../../lib/store.ts';
import type { Call, SavedSeat } from './types.ts';

export const EARLY_MS = 60_000;
const KEPT_MS = 3 * 24 * 3600_000;
const NOBODY: SavedSeat = { seat: 'me', say: '', at: 0 };

const seats = () => (db.meetingSeats ??= {});
export const seatOf = (key: string): SavedSeat =>
  Object.hasOwn(seats(), key) ? (seats()[key] ?? NOBODY) : NOBODY;

const linkIn = (key: string) => key.split('|')[0];

function covers({ doneFor, sentOutAt }: SavedSeat, { start, end }: Pick<Call, 'start' | 'end'>) {
  const isDuring = (at?: number) => at !== undefined && at >= start && at < end;
  return isDuring(doneFor) || (sentOutAt !== undefined && isDuring(sentOutAt + EARLY_MS));
}

const visitsTo = (call: Pick<Call, 'key' | 'start' | 'end'>) =>
  Object.entries(seats()).filter(
    ([key, seat]) => linkIn(call.key) && linkIn(key) === linkIn(call.key) && covers(seat, call),
  );
export const wasThere = (call: Pick<Call, 'key' | 'start' | 'end'>) => visitsTo(call).length > 0;

export function forgetVisits(call: Pick<Call, 'key' | 'start' | 'end'>) {
  for (const [, seat] of visitsTo(call)) {
    delete seat.doneFor;
    delete seat.sentOutAt;
  }
}

export function saveSeat(key: string, part: Partial<SavedSeat>) {
  for (const [old, { at }] of Object.entries(seats())) if (now() - at > KEPT_MS) delete seats()[old];
  seats()[key] = { ...seatOf(key), ...part, at: now() };
  save();
}
