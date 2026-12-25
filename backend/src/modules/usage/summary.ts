import { now } from '../../lib/store.ts';
import type { UsageRow } from '../../types/data.ts';
import { DAY, dayOf } from './days.ts';
import { usageRows } from './repository.ts';
import type { DayOfWork } from './types.ts';

const USUAL_DAYS = 30;

const tokensOf = ({ input, output, cacheRead, cacheWrite, tokens }: UsageRow) =>
  (input || 0) + (output || 0) + (cacheRead || 0) + (cacheWrite || 0) + (tokens || 0);

function addTo(day: DayOfWork, row: UsageRow) {
  const source = row.source || 'other';
  day.bots[row.agentId] = (day.bots[row.agentId] || 0) + row.costUsd;
  day.botRuns[row.agentId] = (day.botRuns[row.agentId] || 0) + 1;
  day.sources[source] = (day.sources[source] || 0) + row.costUsd;
  day.runs++;
  day.tokens += tokensOf(row);
}

export function summary(days = USUAL_DAYS) {
  const end = dayOf(now()) + DAY;
  const found = new Map<number, DayOfWork>();
  for (let day = end - days * DAY; day < end; day += DAY)
    found.set(day, { day, bots: {}, botRuns: {}, sources: {}, runs: 0, tokens: 0 });
  for (const row of usageRows()) {
    const day = found.get(dayOf(row.at));
    if (day) addTo(day, row);
  }
  return [...found.values()];
}
