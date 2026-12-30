import type { ChatRow } from '@shared/chat.ts';
import type { BotModel } from '@shared/window.ts';
import { chatRowsSchema } from '@shared/window.ts';
import type { ChatWait } from '@/features/chat/index.ts';
import { getFromBrok } from '@/lib/api.ts';
import { Store } from '@/lib/Store.ts';
import { joinRows, type LoadedRows } from './joinRows.ts';

const ROWS_AT_ONCE = 150;

export interface ChatState {
  botId: string;
  shownBotId: string;
  rows: ChatRow[];
  hasMore: boolean;
  visit: number;
  arrival: number;
  isBlank: boolean;
  isLoading: boolean;
  wait: ChatWait;
  opening: number;
  model: BotModel | null;
  modelName: string;
}

export const loadRows = (agentId: string, before?: number) => {
  const query = new URLSearchParams({ agent: agentId, limit: String(ROWS_AT_ONCE) });
  if (before) query.set('before', String(before));
  return getFromBrok(`/brok/app/rows?${query}`, chatRowsSchema);
};

class ChatStore extends Store<ChatState> {
  #coming = new Map<string, ChatRow>();
  #kept = new Map<string, LoadedRows>();
  #frame = 0;

  constructor() {
    super({
      ...{ botId: '', shownBotId: '', rows: [], hasMore: false, visit: 0, arrival: 0 },
      ...{ isBlank: true, isLoading: false, wait: 'none', opening: 0, model: null, modelName: '' },
    });
  }

  change(part: Partial<ChatState>) {
    this.set({ ...this.state, ...part });
  }

  row = (id: string) => this.#coming.get(id) ?? this.state.rows.find(row => row.id === id);

  isShown = (botId: string) => !this.state.isBlank && this.state.shownBotId === botId;

  start(botId: string, isArrival: boolean, isBlank: boolean) {
    this.#coming.clear();
    this.#keepShown();
    const { arrival, opening } = this.state;
    this.change({
      ...{ botId, isLoading: true, wait: 'none', opening: opening + 1, model: null },
      isBlank: isBlank || this.state.isBlank,
      arrival: isArrival ? arrival + 1 : arrival,
    });
    const kept = this.#kept.get(botId);
    if (kept && isArrival) this.#show(kept, true);
  }

  forget(botId: string) {
    this.#kept.delete(botId);
    if (this.state.shownBotId === botId) this.change({ rows: [], hasMore: false, isBlank: true });
  }

  finish(fresh: LoadedRows, keepsPlace: boolean) {
    const { botId, rows, hasMore, wait } = this.state;
    const loaded = this.isShown(botId) ? joinRows({ rows, more: hasMore }, fresh) : fresh;
    this.change({ isLoading: false, wait: wait === 'none' ? 'none' : 'leaving' });
    this.#show({ ...loaded, rows: this.#withComing(loaded.rows) }, !keepsPlace);
  }

  setModel(model: BotModel) {
    this.change({ model, modelName: model.brain.name });
  }

  take(rows: ChatRow[]) {
    for (const row of rows) this.#coming.set(row.id, row);
    if (!this.isShown(this.state.botId)) return;
    this.#frame ||= requestAnimationFrame(() => {
      this.#frame = 0;
      if (this.isShown(this.state.botId)) this.change({ rows: this.#withComing(this.state.rows) });
    });
  }

  async loadEarlier() {
    const { botId, rows } = this.state;
    const [first] = rows;
    if (!first?.seq) return;
    const earlier = await loadRows(botId, first.seq);
    if (this.state.botId !== botId) return;
    const known = new Set(this.state.rows.map(({ id }) => id));
    const added = earlier.rows.filter(({ id }) => !known.has(id));
    this.change({ rows: [...added, ...this.state.rows], hasMore: earlier.more });
  }

  #show({ rows, more }: LoadedRows, isVisit: boolean) {
    const { botId, visit } = this.state;
    this.change({
      ...{ rows, hasMore: more, shownBotId: botId, isBlank: false },
      visit: isVisit ? visit + 1 : visit,
    });
  }

  #keepShown() {
    const { shownBotId, rows, hasMore, isBlank } = this.state;
    if (isBlank || !shownBotId) return;
    this.#kept.set(shownBotId, {
      rows: rows.slice(-ROWS_AT_ONCE),
      more: hasMore || rows.length > ROWS_AT_ONCE,
    });
  }

  #withComing(rows: ChatRow[]) {
    if (!this.#coming.size) return rows;
    const known = new Set(rows.map(({ id }) => id));
    const added = [...this.#coming.values()].filter(({ id }) => !known.has(id));
    const next = [...rows.map(row => this.#coming.get(row.id) ?? row), ...added];
    if (!this.state.isLoading) this.#coming.clear();
    return next;
  }
}

export const chatStore = new ChatStore();
