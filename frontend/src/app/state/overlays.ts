import type { WelcomeHandle } from '@/features/welcome/index.ts';
import { Store } from '@/lib/Store.ts';

const FADING_MS = 200;

class FocusKeepingStore extends Store<boolean> {
  #focusBefore: Element | null = null;

  constructor() {
    super(false);
  }
  open() {
    this.#focusBefore = document.activeElement;
    this.set(true);
  }
  close = (givesFocusBack = true) => {
    this.set(false);
    if (givesFocusBack && this.#focusBefore instanceof HTMLElement)
      this.#focusBefore.focus({ preventScroll: true });
    this.#focusBefore = null;
  };
}
export const finderStore = new FocusKeepingStore();
export const shortcutsStore = new FocusKeepingStore();

interface TakeOverState {
  botId: string;
  isOpen: boolean;
  visit: number;
}
class TakeOverStore extends Store<TakeOverState> {
  constructor() {
    super({ botId: '', isOpen: false, visit: 0 });
  }
  open(botId: string) {
    this.set({ botId, isOpen: true, visit: this.state.visit + 1 });
  }
  close() {
    const { visit } = this.state;
    this.set({ ...this.state, isOpen: false });
    setTimeout(() => {
      if (!this.state.isOpen && this.state.visit === visit) this.drop();
    }, FADING_MS);
  }
  drop = () => this.set({ ...this.state, botId: '', isOpen: false });
}
export const takeOverStore = new TakeOverStore();

export interface WelcomeState {
  start: unknown;
  topics: unknown;
  item?: string;
  isLeaving: boolean;
}
class WelcomeStore extends Store<WelcomeState | null> {
  handle: WelcomeHandle | null = null;
  focusBefore: Element | null = null;

  constructor() {
    super(null);
  }
  open = (opening: Omit<WelcomeState, 'isLeaving'>) => this.set({ ...opening, isLeaving: false });
  leave = () => {
    if (this.state) this.set({ ...this.state, isLeaving: true });
  };
  drop = () => {
    this.handle = null;
    this.set(null);
  };
}
export const welcomeStore = new WelcomeStore();
