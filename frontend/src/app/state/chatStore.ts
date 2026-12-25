import type { ChatRow } from '@shared/chat.ts';
import type { BotModel } from '@shared/window.ts';
import { chatRowsSchema } from '@shared/window.ts';
import { getFromBrok } from '@/lib/api.ts';
import { Store } from '@/lib/Store.ts';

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
  #frame = 0;

  constructor() {
    super({
      ...{ botId: '', shownBotId: '', rows: [], hasMore: false, visit: 0, arrival: 0 },
      ...{ isBlank: true, isLoading: false, model: null, modelName: '' },
    });
  }

  change(part: Partial<ChatState>) {
    this.set({ ...this.state, ...part });
  }

  row = (id: string) => this.#coming.get(id) ?? this.state.rows.find(row => row.id === id);

  start(botId: string, isArrival: boolean, isBlank: boolean) {
    this.#coming.clear();
    const { arrival } = this.state;
    this.change({
      ...{ botId, isLoading: true, model: null, isBlank: isBlank || this.state.isBlank },
      arrival: isArrival ? arrival + 1 : arrival,
    });
  }

  finish(rows: ChatRow[], hasMore: boolean, model: BotModel | null) {
    const { botId, visit, modelName } = this.state;
    this.change({
      ...{ rows: this.#withComing(rows), hasMore, visit: visit + 1, shownBotId: botId },
      ...{ isLoading: false, isBlank: false },
      ...{ model, modelName: model?.brain.name ?? modelName },
    });
  }

  setModel(model: BotModel) {
    this.change({ model, modelName: model.brain.name });
  }

  take(rows: ChatRow[]) {
    for (const row of rows) this.#coming.set(row.id, row);
    if (this.state.isLoading) return;
    this.#frame ||= requestAnimationFrame(() => {
      this.#frame = 0;
      if (!this.state.isLoading) this.change({ rows: this.#withComing(this.state.rows) });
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

  #withComing(rows: ChatRow[]) {
    if (!this.#coming.size) return rows;
    const known = new Set(rows.map(({ id }) => id));
    const added = [...this.#coming.values()].filter(({ id }) => !known.has(id));
    const next = [...rows.map(row => this.#coming.get(row.id) ?? row), ...added];
    this.#coming.clear();
    return next;
  }
}

export const chatStore = new ChatStore();
