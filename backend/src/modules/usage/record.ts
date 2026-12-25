import * as Config from '../../config/config.ts';
import { now } from '../../lib/store.ts';
import type { UsageRow } from '../../types/data.ts';
import { DAY, dayOf } from './days.ts';
import { addRow, botWith, save, usageRows } from './repository.ts';

type SpikeAlert = (agentId: string, name: string, today: number, average: number) => unknown;

const LEAST_SPIKE_USD = 5;
const TIMES_THE_USUAL = 3;
const DAYS_COMPARED = 7;

let alertUser: SpikeAlert = () => {};
export const onSpike = (alert: SpikeAlert) => {
  alertUser = alert;
};

function costByDay(agentId: string, from: number) {
  const costs = new Map<number, number>();
  for (const row of usageRows()) {
    const day = dayOf(row.at);
    if (row.agentId === agentId && day >= from) costs.set(day, (costs.get(day) || 0) + row.costUsd);
  }
  return costs;
}

function averageBefore(today: number, costs: Map<number, number>) {
  const past = [...costs].filter(([day]) => day < today).map(([, cost]) => cost);
  return past.length ? past.reduce((sum, cost) => sum + cost, 0) / past.length : 0;
}

function checkSpike(agentId: string) {
  if (Config.get().spikeOff) return;
  const today = dayOf(now());
  const costs = costByDay(agentId, today - DAYS_COMPARED * DAY);
  const cost = costs.get(today) || 0;
  const average = averageBefore(today, costs);
  const bot = botWith(agentId);
  if (!bot || bot.spikeAlertDay === today) return;
  if (cost < LEAST_SPIKE_USD || (average && cost < average * TIMES_THE_USUAL)) return;
  bot.spikeAlertDay = today;
  save();
  alertUser(agentId, bot.name, cost, average);
}

export function record(row: Omit<UsageRow, 'at'>) {
  addRow(row);
  checkSpike(row.agentId);
}
