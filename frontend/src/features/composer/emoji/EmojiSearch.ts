import { Store } from '@/lib/Store.ts';
import type { MessageField } from '../field/MessageField.ts';
import { askedEmoji, findEmojis, type FoundEmoji } from './emojis.ts';

const STEPS: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
const LETTERS_TO_PICK_WITH_ENTER = 2;
const NOTHING: Search = { found: [], at: 0, isSure: false };

interface Search {
  found: FoundEmoji[];
  at: number;
  isSure: boolean;
}

export class EmojiSearch extends Store<Search> {
  #field: () => MessageField;
  #onPicked: () => void;
  #closedAt = '';

  constructor(field: () => MessageField, onPicked: () => void) {
    super(NOTHING);
    this.#field = field;
    this.#onPicked = onPicked;
  }

  look = () => {
    const before = this.#before();
    const asked = askedEmoji(before);
    if (asked === null) this.#closedAt = '';
    const isClosed = !!this.#closedAt && before.startsWith(this.#closedAt);
    if (asked === null || isClosed) return this.close();
    this.set({ found: findEmojis(asked), at: 0, isSure: asked.length >= LETTERS_TO_PICK_WITH_ENTER });
  };

  close = () => {
    if (this.state.found.length) this.set(NOTHING);
  };

  press({ key }: { key: string }) {
    const { found, at, isSure } = this.state;
    const chosen = found[at];
    if (!chosen) return false;
    const step = STEPS[key];
    if (step) this.set({ found, at: (at + step + found.length) % found.length, isSure: true });
    else if (key === 'Escape') this.#dismiss();
    else if (key === 'Tab' || (key === 'Enter' && isSure)) this.pick(chosen);
    else return false;
    return true;
  }

  pick({ emoji }: FoundEmoji) {
    const before = this.#before();
    this.#field().replaceBefore(before.length - before.lastIndexOf(':'), `${emoji} `);
    this.close();
    this.#onPicked();
  }

  #dismiss() {
    this.#closedAt = this.#before();
    this.close();
  }

  #before() {
    const { words, selection } = this.#field();
    const [from, to] = selection;
    return from === to ? words.slice(0, to) : '';
  }
}
