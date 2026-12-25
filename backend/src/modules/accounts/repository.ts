import { db, now, save } from '../../lib/store.ts';
import type { AccountLimit } from '../../types/data.ts';
import type { KeyAccount } from './types.ts';

const LABEL_LENGTH = 40;
const LIMIT_LASTS_MS = 3600_000;

export const saveAccounts = () => save();
export const botOf = (id: string) => db.agents[id];
export const allBots = () => Object.values(db.agents);
export const mainBotId = () => db.settings.mainAgentId;

export const keyAccounts = (): KeyAccount[] => (db.apiKeyAccounts ??= []);
export const isKey = (id?: string) => keyAccounts().some(account => account.id === id);
export const forgetKeyAccount = (id: string) => {
  db.apiKeyAccounts = keyAccounts().filter(account => account.id !== id);
};

export const labelOf = (id: string) => (db.accountLabels ?? {})[id];
export function setLabel(id: string, label: unknown) {
  (db.accountLabels ??= {})[id] = String(label || '').slice(0, LABEL_LENGTH);
  save();
}
export const forgetLabel = (id: string) => {
  if (db.accountLabels) delete db.accountLabels[id];
};

export const limitOf = (id: string) => (db.accountLimits ?? {})[id];
export function isOut(id: string) {
  const limit = limitOf(id);
  return !!limit && now() - limit.at < LIMIT_LASTS_MS;
}
export const allLimits = (): Record<string, AccountLimit> => (db.accountLimits ??= {});

export function spentToday(id: string) {
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const spent = (db.usage ?? [])
    .filter(row => row.at >= Number(midnight) && (row.account || 'default') === id)
    .reduce((sum, row) => sum + row.costUsd, 0);
  return Number(spent.toFixed(2));
}
