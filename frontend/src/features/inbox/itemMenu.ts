import { firstLine, type Entry } from './entries.ts';
import type { InboxView } from './useInboxView.ts';

interface MenuItem {
  label: string;
  icon: string;
  risky?: boolean;
  run: () => unknown;
}
export interface ItemMenu {
  title: string;
  items: MenuItem[];
}
export type FoldAway = (row: Element) => Promise<void>;
export type MenuOf = (row: HTMLElement) => ItemMenu | null;

const TITLE_LENGTH = 60;

export function menuFor(
  entry: Entry,
  { chosen, choose, close, changes }: InboxView,
  onOpenChat: (botId: string) => void,
  foldAway: () => Promise<void>,
): ItemMenu {
  const open = { label: 'Open', icon: 'open', run: () => choose(entry) };
  const chat = {
    label: `Open ${entry.botName}'s chat`,
    icon: 'chat',
    run: () => onOpenChat(entry.botId),
  };
  const title = entry.title || firstLine(entry.message).slice(0, TITLE_LENGTH) || entry.botName;
  if (entry.need) return { title, items: [open, chat] };

  const mark = {
    label: entry.read ? 'Mark unread' : 'Mark read',
    icon: 'tick',
    run: () => changes.setRead(entry.id, !entry.read),
  };
  const remove = {
    label: 'Delete',
    icon: 'trash',
    risky: true,
    async run() {
      await changes.remove(entry.id);
      await foldAway();
      changes.forget(entry.id);
      if (chosen?.id === entry.id) close();
    },
  };
  return { title, items: [open, mark, chat, remove] };
}
