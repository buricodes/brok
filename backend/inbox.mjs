import { db, save, now, rid } from './store.mjs';
import * as BR from './brain.mjs';

const MAX = 300;
const COLLAPSE_MS = 24 * 60 * 60_000;
export const SECTIONS = ['needs', 'heads', 'errors', 'done'];

const items = () => (db.inbox ??= []);

export function add({ botId, section, title = '', message = '', key = null, level = 'info' }) {
  const name = db.agents[botId]?.name || 'Brok';
  const t = now();
  const hit = key && items().find(i => i.key === key && !i.recoveredAt && t - i.at < COLLAPSE_MS);
  if (hit) {
    Object.assign(hit, { at: t, title: title || hit.title, message: message || hit.message, count: (hit.count || 1) + 1, read: false, level });
    save(); return hit;
  }
  const item = { id: rid('in_'), at: t, botId, botName: name, section, title, message: String(message).slice(0, 2000), key, level, count: 1, read: false };
  items().unshift(item);
  BR.pulse(botId, 'hub:inbox');
  if (items().length > MAX) items().length = MAX;
  save(); return item;
}

export function recovered(botId) {
  const open = items().find(i => i.section === 'errors' && i.botId === botId && !i.recoveredAt);
  if (!open) return;
  open.recoveredAt = now(); save();
}

export function list() {
  return items().map(i => ({ ...i, botName: db.agents[i.botId]?.name || i.botName }));
}
export const unread = () => items().filter(i => !i.read).length;
export function markRead(id) { for (const i of items()) if (!id || i.id === id) i.read = true; save(); }
export function clear(section) { db.inbox = items().filter(i => section && i.section !== section); save(); }

export const MODES = ['all', 'important', 'mute'];
export function audible(botId, { level = 'info', section = 'heads' } = {}) {
  const mode = db.agents[botId]?.notify || 'all';
  if (section === 'needs' || mode === 'all') return true;
  if (mode === 'mute') return false;
  return level === 'attention' || section === 'errors';
}
