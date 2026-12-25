import type { Alert, PendingItem } from './types.ts';

const ALERTS_KEPT = 60;
const alerts: Alert[] = [];
const pending = new Map<string, PendingItem>();
const needing: ((botId: string) => void)[] = [];
let counted = 0;

const nextId = (start: string) => {
  counted += 1;
  return start + counted;
};

export function pushAlert(given: Partial<Alert> = {}) {
  const alert: Alert = {
    id: nextId('al_'),
    ts: Date.now(),
    kind: 'info',
    level: 'info',
    botName: 'Brok',
    title: '',
    message: '',
    ...given,
  };
  alerts.push(alert);
  while (alerts.length > ALERTS_KEPT) alerts.shift();
  return alert;
}
export function recentAlerts(after: unknown) {
  const time = Number(after) || 0;
  return alerts.filter(({ ts }) => ts > time);
}

export const onNeed = (listener: (botId: string) => void) => needing.push(listener);
export const needs = (botId?: string) => {
  if (botId) for (const listener of needing) listener(botId);
};

export function addPending(given: Partial<PendingItem> = {}) {
  needs(given.botId);
  const id = given.id || nextId('pend_');
  pending.set(id, {
    kind: 'question',
    botName: 'Brok',
    summary: '',
    requestId: '',
    botId: '',
    ts: Date.now(),
    ...given,
    id,
  });
  return id;
}
export function removePending(id: string) {
  pending.delete(id);
}
export function clearPendingFor(botId: string) {
  for (const [id, item] of pending) if (item.botId === botId) pending.delete(id);
}
export const listPending = () => [...pending.values()].sort((one, other) => one.ts - other.ts);
