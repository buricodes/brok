import type { ChatRow, RowBody } from '@shared/chat.ts';
import type { ChatNews } from './chat.ts';
import { NO_TOOLS } from './chatTools.ts';

export const row = (id: string, b: Partial<RowBody> = {}): ChatRow => ({
  id,
  b: { kind: 'message', role: 'assistant', ...b },
});

const nova = { id: 'nova', name: 'Nova', shape: 'cloud', color: 'green', isRoom: false, members: null };

export const chatNews = (rows: ChatRow[], more: Partial<ChatNews> = {}): ChatNews => ({
  visit: 1,
  bot: nova,
  mainBot: 'brok',
  team: [nova],
  isLive: false,
  isBlank: false,
  hasMore: false,
  rows,
  reading: '',
  userName: 'Sam',
  tools: NO_TOOLS,
  handOff: '',
  answers: {},
  ...more,
});
