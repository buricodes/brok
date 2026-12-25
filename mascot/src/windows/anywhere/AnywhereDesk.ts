import { Store } from '@/lib/Store.ts';
import { tellMac, type AnywhereNews, type Showing } from './bridge.ts';
import { openChoices } from './choices.tsx';

const LEAVE_MS = 170;

export interface CardFault {
  text: string;
  count: number;
}
export interface DeskState {
  turn: number;
  showing: Showing | null;
  isLeaving: boolean;
  isSwap: boolean;
  fault: CardFault | null;
}

const LEFT_BY_BLUR = ['result', 'snippet'];

export class AnywhereDesk extends Store<DeskState> {
  #cardHasWords = false;
  #isCardOpen = false;

  constructor() {
    super({ turn: 0, showing: null, isLeaving: false, isSwap: false, fault: null });
  }

  hear = (news: AnywhereNews) => {
    if (news.kind === 'fault') return this.#fail(news.text);
    if (news.kind === 'blur') return this.#blur();
    this.#isCardOpen = news.kind === 'card';
    this.#cardHasWords = false;
    if (news.kind === 'menu') openChoices(news);
    const { showing, isLeaving, turn } = this.state;
    const isSwap = news.kind === 'pill' && showing?.kind === 'pill' && !isLeaving;
    this.set({ turn: isSwap ? turn : turn + 1, showing: news, isLeaving: false, isSwap, fault: null });
  };

  leave = () => {
    const { showing, isLeaving } = this.state;
    if (!showing || isLeaving) return;
    this.set({ ...this.state, isLeaving: true });
    setTimeout(() => {
      if (this.state.showing !== showing) return;
      this.set({ ...this.state, showing: null, isLeaving: false });
      tellMac('close', showing.view);
    }, LEAVE_MS);
  };

  closeCard = () => {
    if (!this.#isCardOpen) return;
    this.#isCardOpen = false;
    tellMac('sendClose');
  };

  noteCardWords = (hasWords: boolean) => {
    this.#cardHasWords = hasWords;
  };

  leavePanel = () => {
    if (this.#isPanel()) this.leave();
  };

  get isCardOpen() {
    return this.#isCardOpen;
  }

  #isPanel = () => LEFT_BY_BLUR.includes(this.state.showing?.kind ?? '');

  #blur() {
    if (!this.#isCardOpen) return this.leavePanel();
    if (!this.#cardHasWords) this.closeCard();
  }

  #fail(text: string) {
    if (!this.#isCardOpen) return;
    this.set({ ...this.state, fault: { text, count: (this.state.fault?.count ?? 0) + 1 } });
  }
}
