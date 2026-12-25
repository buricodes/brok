import { now } from '../../lib/store.ts';
import { DAY, dayOf } from './days.ts';
import { usageRows } from './repository.ts';
import { SOURCES } from './sources.ts';

const USUAL_DAYS = 30;
const CENTS = 100;

class CentsByDay {
  readonly #cents = new Map<string, number>();
  add(day: number, name: string, costUsd: number) {
    const key = `${day}|${name}`;
    this.#cents.set(key, (this.#cents.get(key) || 0) + costUsd * CENTS);
  }
  list() {
    return [...this.#cents].map(([key, cents]) => {
      const end = key.indexOf('|');
      const dayMs = BigInt(key.slice(0, end));
      return { dayMs, name: key.slice(end + 1), cents: BigInt(Math.round(cents)) };
    });
  }
}

export function breakdown(days = USUAL_DAYS) {
  const end = dayOf(now()) + DAY;
  const start = end - days * DAY;
  const bySource = new CentsByDay();
  const byBot = new CentsByDay();
  for (const row of usageRows()) {
    const day = dayOf(row.at);
    if (row.at < start - DAY || day < start) continue;
    bySource.add(day, String(row.source), row.costUsd);
    byBot.add(day, String(row.agentId), row.costUsd);
  }
  return {
    billedCents: {
      periodStartMs: BigInt(start),
      periodEndMs: BigInt(end),
      bySource: bySource
        .list()
        .map(({ dayMs, name, cents }) => ({ dayMs, source: SOURCES[name] || SOURCES.other!, cents })),
      byBot: byBot.list().map(({ dayMs, name, cents }) => ({ dayMs, botId: name, cents })),
    },
  };
}
