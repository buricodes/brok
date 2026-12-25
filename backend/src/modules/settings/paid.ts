import { db } from '../../lib/store.ts';
import type { UsageRow } from '../../types/data.ts';

const DAY_MS = 86400_000;

interface Bill {
  usd: number;
  bots: Set<string>;
}

function payerOf(row: UsageRow) {
  if (row.via === 'local') return 'local';
  if (row.account === 'api' || row.via === 'key') return `key:${row.provider || 'anthropic'}`;
  return 'plan';
}

export function paidInLast(days: number) {
  const from = Date.now() - days * DAY_MS;
  const bills = new Map<string, Bill>();
  for (const row of db.usage ?? []) {
    if (row.at < from) continue;
    const payer = payerOf(row);
    const bill = bills.get(payer) ?? { usd: 0, bots: new Set<string>() };
    bill.usd += row.costUsd;
    bill.bots.add(row.agentId);
    bills.set(payer, bill);
  }
  return [...bills].map(([id, { usd, bots }]) => ({ id, usd: +usd.toFixed(2), bots: [...bots] }));
}
