import { z } from 'zod';
import { Store, without } from '@/lib/Store.ts';

const PLACE = 'brokDrafts';
const draftsSchema = z.record(z.string(), z.string());
type DraftList = z.infer<typeof draftsSchema>;

function savedDrafts(): DraftList {
  try {
    return draftsSchema.parse(JSON.parse(localStorage.getItem(PLACE) || '{}'));
  } catch {
    return {};
  }
}

class Drafts extends Store<DraftList> {
  constructor() {
    super(savedDrafts());
  }

  of = (botId: string) => this.state[botId] ?? '';

  keep(botId: string, words: string) {
    if (!botId || this.of(botId) === (words.trim() && words)) return;
    this.set(words.trim() ? { ...this.state, [botId]: words } : without(this.state, botId));
    localStorage.setItem(PLACE, JSON.stringify(this.state));
  }

  addBefore(botId: string, words: string) {
    const before = this.of(botId);
    this.keep(botId, before ? `${words}\n${before}` : words);
  }
}

export const drafts = new Drafts();
