import type { DayOfWork } from '@shared/usage.ts';

type Amounts = Record<string, number>;
const NICE_STEPS = [0.5, 1, 2, 5, 10, 25, 50, 100, 250, 500];
const MOST_LINES = 2.6;

const sumOf = (amounts: Amounts) => Object.values(amounts).reduce((sum, amount) => sum + amount, 0);
export const totalOf = (day: DayOfWork) => sumOf(day.bots);

function addUp(parts: Amounts[]): Amounts {
  const sums: Amounts = {};
  for (const part of parts)
    for (const [id, amount] of Object.entries(part)) sums[id] = (sums[id] ?? 0) + amount;
  return sums;
}

export function summarise(days: DayOfWork[]) {
  const byBot = addUp(days.map(day => day.bots));
  return {
    all: days.reduce((sum, day) => sum + totalOf(day), 0),
    ranking: Object.entries(byBot)
      .map(([id, amount]) => ({ id, amount }))
      .sort((a, b) => b.amount - a.amount),
    runs: addUp(days.map(day => day.botRuns ?? {})),
    sources: addUp(days.map(day => day.sources)),
  };
}

export function scaleOf(days: DayOfWork[]) {
  const most = Math.max(...days.map(totalOf));
  const step = NICE_STEPS.find(nice => most / nice <= MOST_LINES) ?? Math.ceil(most / 2);
  const top = Math.max(step, Math.ceil(most / step) * step);
  return { top, lines: [step, step * 2].filter(line => line <= top) };
}

export function busiestDay(days: DayOfWork[], bot: string) {
  const worked = days.filter(day => (day.bots[bot] ?? 0) > 0);
  const best = worked.reduce<DayOfWork | undefined>(
    (most, day) => (!most || (day.bots[bot] ?? 0) > (most.bots[bot] ?? 0) ? day : most),
    undefined,
  );
  return { worked: worked.length, best };
}
