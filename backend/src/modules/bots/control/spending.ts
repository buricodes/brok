import { control, everyCost, saveBots } from '../repository.ts';
import type { Cap, CapChange } from '../types.ts';

function startOfDay() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return start;
}
function startOfMonth() {
  const start = startOfDay();
  start.setDate(1);
  return start;
}
function spentSince(start: Date, agentId?: string) {
  const from = start.getTime();
  let sum = 0;
  for (const cost of everyCost())
    if (cost.at >= from && (!agentId || cost.agentId === agentId)) sum += cost.costUsd || 0;
  return sum;
}
const spent = (agentId?: string): Cap => ({
  day: spentSince(startOfDay(), agentId),
  month: spentSince(startOfMonth(), agentId),
});
export const botSpent = (id: string) => spent(id);

export function caps() {
  const { caps: everyone, botCaps } = control();
  return { day: everyone.day || 0, month: everyone.month || 0, bots: botCaps, spent: spent() };
}

const amount = (given: unknown) => Math.max(0, Number(given) || 0);

export function setCaps({ day, month }: CapChange) {
  const { caps: everyone } = control();
  if (day !== undefined) everyone.day = amount(day);
  if (month !== undefined) everyone.month = amount(month);
  saveBots();
}
export function setBotCap(id: string, { day, month }: CapChange) {
  const { botCaps } = control();
  const before: Partial<Cap> = botCaps[id] || {};
  const cap = {
    day: day !== undefined ? amount(day) : before.day || 0,
    month: month !== undefined ? amount(month) : before.month || 0,
  };
  if (cap.day || cap.month) botCaps[id] = cap;
  else delete botCaps[id];
  saveBots();
}

export function limitReached(id: string) {
  const { caps: everyone, botCaps } = control();
  const all = spent();
  if (everyone.day && all.day >= everyone.day) return `the daily limit of $${everyone.day} for all Bots`;
  if (everyone.month && all.month >= everyone.month)
    return `the monthly limit of $${everyone.month} for all Bots`;
  const own: Partial<Cap> = botCaps[id] || {};
  if (!own.day && !own.month) return null;
  const mine = spent(id);
  if (own.day && mine.day >= own.day) return `its daily limit of $${own.day}`;
  if (own.month && mine.month >= own.month) return `its monthly limit of $${own.month}`;
  return null;
}
