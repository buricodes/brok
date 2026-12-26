import { now } from '../../../lib/store.ts';
import * as DayLog from '../../day/index.ts';
import * as Live from '../live/index.ts';
import { changed } from '../changes.ts';
import { leaveOldCall } from './computer.ts';
import { saveSeat, seatOf } from './seats.ts';
import { callFor, eventsToday, missing } from './today.ts';
import { visitCall } from './visit.ts';
import { visitNow } from './visitNow.ts';

const LOOK_EVERY_MS = Number(process.env.BROK_JOIN_TICK) || 15_000;
const EARLY_MS = 60_000;
const TOO_LATE_MS = 60_000;

const isDue = ({ key, start, end }: { key: string; start: number; end: number }) =>
  start - now() < EARLY_MS && end - now() > TOO_LATE_MS && seatOf(key).doneFor !== start;

function whatStops() {
  if (visitNow()) return 'Brok is still in another meeting';
  if (Live.current()) return 'Brok already writes notes on this computer';
  return missing();
}

async function look() {
  await DayLog.refreshCalendar();
  for (const event of eventsToday().filter(isDue)) {
    const call = callFor(event.key);
    if (!call || visitNow()?.key === event.key) continue;
    const why = whatStops();
    if (!why) {
      visitCall(call).catch(() => {});
      continue;
    }
    if (seatOf(event.key).why === why) continue;
    saveSeat(event.key, { why });
    changed();
  }
}

export function startWatching() {
  leaveOldCall().catch(() => {});
  setInterval(() => look().catch(() => {}), LOOK_EVERY_MS).unref();
}
