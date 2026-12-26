import type { SideTab } from '@/features/side/index.ts';
import { Store } from '@/lib/Store.ts';
import { chatStore } from './chatStore.ts';
import { isChatOpen } from './place.ts';
import { team } from './team.ts';

const CLOSING_MS = 260;

export interface SideState {
  shown:
    | { kind: 'bot'; botId: string; tab: SideTab }
    | { kind: 'page'; pageId: string }
    | { kind: 'file'; place: string }
    | { kind: 'look' }
    | null;
  isOpen: boolean;
  isWide: boolean;
  opening: number;
  visit: number;
}

class SidePanelStore extends Store<SideState> {
  #closing = 0;

  constructor() {
    super({ shown: null, isOpen: false, isWide: false, opening: 0, visit: 0 });
  }

  get openTab() {
    const { shown, isOpen } = this.state;
    if (!isOpen || !shown) return '';
    return shown.kind === 'bot' ? shown.tab : shown.kind;
  }

  open = (wanted: SideTab) => {
    const bot = team.find(chatStore.state.botId);
    if (!isChatOpen() || !bot) return;
    const tab = bot.room ? 'info' : wanted;
    const isWide = tab === 'computer' && this.state.isWide && this.openTab === 'computer';
    this.#show({ kind: 'bot', botId: bot.id, tab }, isWide);
  };

  toggle = (tab: SideTab) => (this.openTab === tab ? this.close() : this.open(tab));

  openPage(pageId: string) {
    this.#show({ kind: 'page', pageId }, true);
  }

  openFile(place: string) {
    this.#show({ kind: 'file', place }, false);
  }

  openLook = () => this.#show({ kind: 'look' }, false);

  close = () => {
    if (!this.state.isOpen) return;
    this.set({ ...this.state, isOpen: false });
    clearTimeout(this.#closing);
    this.#closing = window.setTimeout(
      () => this.set({ ...this.state, shown: null, isWide: false }),
      CLOSING_MS,
    );
  };

  toggleWide = () => this.set({ ...this.state, isWide: !this.state.isWide });

  openAgain(tab: SideTab) {
    this.set({ ...this.state, visit: this.state.visit + 1 });
    this.open(tab);
  }

  #show(shown: SideState['shown'], isWide: boolean) {
    clearTimeout(this.#closing);
    this.set({ ...this.state, shown, isWide, isOpen: true, opening: this.state.opening + 1 });
  }
}

export const sidePanel = new SidePanelStore();
