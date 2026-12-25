import { db, now, save } from '../../lib/store.ts';
import type { UsageRow } from '../../types/data.ts';

const KEPT_FOR = 90 * 24 * 60 * 60_000;

export { save };
export const usageRows = (): UsageRow[] => db.usage ?? [];
export const botIds = () => Object.keys(db.agents);
export const botWith = (id: string) => db.agents[id];

export function addRow(row: Omit<UsageRow, 'at'>) {
  const rows = (db.usage ??= []);
  rows.push({ at: now(), ...row, costUsd: Number(row.costUsd.toFixed(6)) });
  const oldest = now() - KEPT_FOR;
  while (rows.length && rows[0]!.at < oldest) rows.shift();
  save();
}

export const isBackfilled = () => !!db.usageBackfilled;
export function addOldRows(found: UsageRow[]) {
  const rows = (db.usage ??= []);
  for (const row of found) rows.push(row);
  rows.sort((one, other) => one.at - other.at);
  for (const row of rows) row.costUsd = Number(row.costUsd.toFixed(6));
  db.usageBackfilled = true;
  save();
}
