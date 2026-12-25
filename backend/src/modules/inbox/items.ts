import { now, rid } from '../../lib/store.ts';
import * as Brain from '../memory/index.ts';
import { botName, items, keepOnly, saveInbox } from './repository.ts';
import type { InboxItem, NewInboxItem } from './types.ts';

const MOST_ITEMS = 300;
const MESSAGE_LENGTH = 2000;
const SAME_FOR_MS = 24 * 60 * 60_000;

function repeat(item: InboxItem, title: string, message: string, level: string) {
  Object.assign(item, {
    at: now(),
    title: title || item.title,
    message: message || item.message,
    count: (item.count || 1) + 1,
    read: false,
    briefed: false,
    level,
  });
  saveInbox();
  return item;
}

function openItem(key: string | null) {
  if (!key) return undefined;
  return items().find(item => item.key === key && !item.recoveredAt && now() - item.at < SAME_FOR_MS);
}

export function add(given: NewInboxItem): InboxItem {
  const { botId, section, title = '', message = '', key = null, level = 'info', feed } = given;
  const before = openItem(key);
  if (before) return repeat(before, title, message, level);
  const item: InboxItem = {
    id: rid('in_'),
    at: now(),
    botId,
    botName: botName(botId) || 'Brok',
    section,
    title,
    message: String(message).slice(0, MESSAGE_LENGTH),
    key,
    level,
    count: 1,
    read: false,
    ...(feed === undefined ? {} : { feed }),
  };
  items().unshift(item);
  Brain.pulse(botId, 'hub:inbox');
  if (items().length > MOST_ITEMS) items().length = MOST_ITEMS;
  saveInbox();
  return item;
}

export function recovered(botId: string) {
  const open = items().find(item => item.section === 'errors' && item.botId === botId && !item.recoveredAt);
  if (!open) return;
  open.recoveredAt = now();
  saveInbox();
}

function isQuietNews({ section, level, key }: InboxItem) {
  if (section === 'heads') return level !== 'attention';
  return section === 'done' && String(key || '').startsWith('routine:');
}
export const isFeed = (item: InboxItem): boolean => item.feed ?? isQuietNews(item);

export const list = (): InboxItem[] =>
  items().map(item => ({ ...item, feed: isFeed(item), botName: botName(item.botId) || item.botName }));
export const unread = () => items().filter(item => !item.read && !isFeed(item)).length;
export const feedUnread = () => items().filter(item => !item.read && isFeed(item)).length;
export const freshFeed = (since: number) =>
  items().filter(item => isFeed(item) && !item.briefed && item.at > since);

export function markBriefed(briefed: InboxItem[]) {
  for (const item of briefed) {
    item.briefed = true;
    item.read = true;
  }
  saveInbox();
}

export function markRead(id?: string, isUnread = false) {
  for (const item of items()) if (!id || item.id === id) item.read = !isUnread;
  saveInbox();
}

export const remove = (id: string) => keepOnly(item => item.id !== id);
export const clear = (section?: string) => keepOnly(item => !!section && item.section !== section);
