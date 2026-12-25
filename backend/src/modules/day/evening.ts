import { reportOf } from './report.ts';
import { memory, save } from './repository.ts';
import { summaryOf } from './summary.ts';
import { today } from './time.ts';

const EVENING_HOUR = 18;
const LEAST_ACTIVE_MINUTES = 120;
const EVENINGS_KEPT = 14;

export async function prepareEvening() {
  const day = today();
  const { seen } = memory();
  if (new Date().getHours() < EVENING_HOUR || seen[day] !== undefined) return;
  if (reportOf(day).active < LEAST_ACTIVE_MINUTES) return;
  await summaryOf(day, { fresh: true });
  seen[day] = false;
  for (const old of Object.keys(seen).sort().slice(0, -EVENINGS_KEPT)) delete seen[old];
  save();
}

export function markSeen(day: string) {
  const { seen } = memory();
  if (seen[day] !== false) return;
  seen[day] = true;
  save();
}
