import type { DayOfWork } from '@shared/usage.ts';

const RECENT_DAYS = 30;

export function sharesOfUsage(days: DayOfWork[]) {
  const totals = new Map<string, number>();
  for (const { bots } of days.slice(-RECENT_DAYS))
    for (const [id, amount] of Object.entries(bots)) totals.set(id, (totals.get(id) ?? 0) + amount);
  const all = [...totals.values()].reduce((sum, amount) => sum + amount, 0);
  return (botId: string) => {
    const share = all && (totals.get(botId) ?? 0) / all;
    if (!share) return '';
    return share < 0.01 ? 'under 1% of usage' : `${Math.round(share * 100)}% of usage`;
  };
}
