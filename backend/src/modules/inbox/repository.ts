import { db, save } from '../../lib/store.ts';
import type { InboxItem } from './types.ts';

export const items = () => (db.inbox ??= []);
export const keepOnly = (isKept: (item: InboxItem) => boolean) => {
  db.inbox = items().filter(isKept);
  save();
};
export const reactions = () => (db.inboxFeedback ??= {});
export const saveInbox = () => save();

export const botName = (id: string) => db.agents[id]?.name;
export const notifyMode = (id: string) => db.agents[id]?.notify || 'all';
