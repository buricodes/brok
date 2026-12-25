import { now } from '../../lib/store.ts';
import { Accounts } from '../accounts/index.ts';
import { usageRows } from './repository.ts';

interface PlanLimit {
  label: string;
  percent: number;
  resets?: string;
}

const HOUR = 3600_000;
const WEEK = 7 * 24 * HOUR;
const STEP = 2 * HOUR;
const STEPS = WEEK / STEP;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const RESET = /(?:([a-z]{3})[a-z]*\s+(\d{1,2})(?:,)?\s+(?:at\s+)?)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i;

function hourOf(hour: string, half: string) {
  return (Number(hour) % 12) + (half.toLowerCase() === 'pm' ? 12 : 0);
}

export function parseReset(text: unknown, from = now()) {
  const found = RESET.exec(String(text || ''));
  if (!found) return 0;
  const [, month, day, hour, minutes, half] = found;
  const moment = new Date(from);
  if (month) {
    const index = MONTHS.indexOf(month.toLowerCase());
    if (index < 0) return 0;
    moment.setMonth(index, Number(day));
  }
  moment.setHours(hourOf(hour!, half!), Number(minutes || 0), 0, 0);
  if (moment.getTime() >= from - HOUR) return moment.getTime();
  if (month) moment.setFullYear(moment.getFullYear() + 1);
  else moment.setDate(moment.getDate() + 1);
  return moment.getTime();
}

function limitNamed(limits: PlanLimit[], name: RegExp) {
  const limit = limits.find(({ label }) => name.test(label));
  if (!limit) return null;
  return { percent: limit.percent, resetAt: parseReset(limit.resets), resets: limit.resets || '' };
}

function costsByStep(accountId: string, start: number) {
  const bots: Record<string, number[]> = {};
  for (const { at, agentId, account, via, costUsd } of usageRows()) {
    if (at < start || (account && account !== accountId) || (via && via !== 'plan')) continue;
    const costs = (bots[agentId] ??= Array(STEPS).fill(0));
    const step = Math.floor((at - start) / STEP);
    if (step < costs.length) costs[step] = Number((costs[step]! + costUsd).toFixed(4));
  }
  return bots;
}

export async function week() {
  const accountId = Accounts.planAccount();
  const { limits } = await Accounts.planOf(accountId);
  const weekly = limitNamed(limits, /week.*all/i) || limitNamed(limits, /week/i);
  const session = limitNamed(limits, /session/i);
  if (!weekly?.resetAt) return { weekly, session, bots: {} };
  const start = weekly.resetAt - WEEK;
  return { weekly, session: session || undefined, start, stepMs: STEP, bots: costsByStep(accountId, start) };
}
