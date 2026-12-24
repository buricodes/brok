// Shared attention state the notch mascot polls: transient alerts, and a live list of things waiting on the user
// (approvals, questions, forms, secret requests) so a Bot never waits silently where only the app would show it.
const alerts = [];
const pending = new Map();
let n = 0;

export function pushAlert(a = {}) {
  const alert = {
    id: 'al_' + ++n,
    ts: Date.now(),
    kind: 'info',
    level: 'info',
    botName: 'Brok',
    title: '',
    message: '',
    ...a,
  };
  alerts.push(alert);
  while (alerts.length > 60) alerts.shift();
  return alert;
}
export function recentAlerts(after) {
  const t = Number(after) || 0;
  return alerts.filter(a => a.ts > t);
}

const needing = [];
export const onNeed = fn => needing.push(fn);
export const needs = botId => {
  if (botId) for (const fn of needing) fn(botId);
};
export function addPending(p = {}) {
  needs(p.botId);
  const id = p.id || 'pend_' + ++n;
  pending.set(id, {
    kind: 'question',
    botName: 'Brok',
    summary: '',
    requestId: '',
    botId: '',
    ts: Date.now(),
    ...p,
    id,
  });
  return id;
}
export function removePending(id) {
  pending.delete(id);
}
export function clearPendingFor(botId) {
  for (const [k, v] of pending) if (v.botId === botId) pending.delete(k);
}
export function listPending() {
  return [...pending.values()].sort((a, b) => a.ts - b.ts);
}
