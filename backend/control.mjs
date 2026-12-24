import { db, save, now } from './store.mjs';
import * as Transcript from './transcript.mjs';
import * as Inbox from './inbox.mjs';

const ctl = () => (db.control ??= { pausedAll: false, paused: {}, caps: { day: 0, month: 0 }, botCaps: {} });
let onPause = () => {};
export const wire = f => {
  onPause = f;
};

const name = id => db.agents[id]?.name || 'Bot';
export const isPaused = id => ctl().pausedAll || !!ctl().paused[id];
export const pausedAll = () => ctl().pausedAll;
export const pausedIds = () => Object.keys(ctl().paused).filter(id => db.agents[id]);

export function pause(id) {
  if (id) {
    if (!db.agents[id]) throw new Error('No such Bot');
    ctl().paused[id] = now();
  } else ctl().pausedAll = true;
  save();
  const ids = id ? [id] : Object.keys(db.agents);
  for (const a of ids) onPause(a);
  return id ? `Paused ${name(id)}.` : 'Paused every Bot.';
}
export function resume(id) {
  if (id) delete ctl().paused[id];
  else {
    ctl().pausedAll = false;
    ctl().paused = {};
  }
  save();
  return id ? `${name(id)} is back on.` : 'Every Bot is back on.';
}

export function wakeOnly(id) {
  if (ctl().pausedAll) {
    for (const other of Object.keys(db.agents)) if (other !== id) ctl().paused[other] ??= now();
    ctl().pausedAll = false;
  }
  return resume(id);
}

const DAY = 24 * 60 * 60_000;
const startOfDay = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const startOfMonth = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(1);
  return d.getTime();
};
function spent(from, agentId) {
  let s = 0;
  for (const r of db.usage ?? [])
    if (r.at >= from && (!agentId || r.agentId === agentId)) s += r.costUsd || 0;
  return s;
}
export function caps() {
  const c = ctl();
  return {
    day: c.caps.day || 0,
    month: c.caps.month || 0,
    bots: c.botCaps,
    spent: { day: spent(startOfDay()), month: spent(startOfMonth()) },
  };
}
export function setCaps({ day, month }) {
  const n = v => Math.max(0, Number(v) || 0);
  if (day !== undefined) ctl().caps.day = n(day);
  if (month !== undefined) ctl().caps.month = n(month);
  save();
}
export function setBotCap(id, { day, month }) {
  const cur = ctl().botCaps[id] || {};
  const n = v => Math.max(0, Number(v) || 0);
  const next = {
    day: day !== undefined ? n(day) : cur.day || 0,
    month: month !== undefined ? n(month) : cur.month || 0,
  };
  if (!next.day && !next.month) delete ctl().botCaps[id];
  else ctl().botCaps[id] = next;
  save();
}
export const botSpent = id => ({ day: spent(startOfDay(), id), month: spent(startOfMonth(), id) });

function overCap(id) {
  const c = ctl();
  const b = c.botCaps[id] || {};
  const day = spent(startOfDay());
  const month = spent(startOfMonth());
  if (c.caps.day && day >= c.caps.day) return `the daily limit of $${c.caps.day} for all Bots`;
  if (c.caps.month && month >= c.caps.month) return `the monthly limit of $${c.caps.month} for all Bots`;
  if (b.day || b.month) {
    const mine = botSpent(id);
    if (b.day && mine.day >= b.day) return `its daily limit of $${b.day}`;
    if (b.month && mine.month >= b.month) return `its monthly limit of $${b.month}`;
  }
  return null;
}

const told = new Map();
export function blocked(id) {
  if (id === db.settings.mainAgentId) return null;
  if (isPaused(id)) return { reason: 'paused', kind: 'paused' };
  const why = overCap(id);
  return why ? { reason: why, kind: 'cap' } : null;
}
export function refuse(id, tx, b) {
  const text =
    b.kind === 'paused'
      ? `${name(id)} is paused. Resume it in Settings, Bots, or ask Brok to resume it.`
      : `${name(id)} stopped because it reached ${b.reason}. Raise the limit in Settings, Bots to keep going.`;
  Transcript.append(tx || id, { kind: 'notice', text });
  if (b.kind === 'cap' && now() - (told.get(id) || 0) > DAY / 4) {
    told.set(id, now());
    Inbox.add({
      botId: id,
      section: 'errors',
      title: 'Usage limit reached',
      message: text,
      key: `cap:${id}`,
    });
  }
}
