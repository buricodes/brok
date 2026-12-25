import type { ChatRow } from '@shared/chat.ts';
import { Store } from '@/lib/Store.ts';

const isNewReply = ({ b }: ChatRow) =>
  b.kind === 'send-message' || (b.kind === 'message' && b.role === 'assistant' && !b.isStreaming);

class Unseen extends Store<ReadonlySet<string>> {
  constructor() {
    super(new Set());
  }

  hear(botId: string, rows: ChatRow[]) {
    if (!this.state.has(botId) && rows.some(isNewReply)) this.set(new Set([...this.state, botId]));
  }
  see(botId: string) {
    if (this.state.has(botId)) this.set(new Set([...this.state].filter(id => id !== botId)));
  }
}

export const unseen = new Unseen();
