import { db, now, save } from '../../../lib/store.ts';
import type { SavedSeat } from './types.ts';

const KEPT_MS = 3 * 24 * 3600_000;
const NOBODY: SavedSeat = { seat: 'me', say: '', at: 0 };

const seats = () => (db.meetingSeats ??= {});
export const seatOf = (key: string): SavedSeat =>
  Object.hasOwn(seats(), key) ? (seats()[key] ?? NOBODY) : NOBODY;

export function saveSeat(key: string, part: Partial<SavedSeat>) {
  for (const [old, { at }] of Object.entries(seats())) if (now() - at > KEPT_MS) delete seats()[old];
  seats()[key] = { ...seatOf(key), ...part, at: now() };
  save();
}
