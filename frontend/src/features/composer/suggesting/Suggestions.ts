import { Store } from '@/lib/Store.ts';
import type { MessageField } from '../field/MessageField.ts';

const STEPS: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };

interface Suggested<Item> {
  asked: string | null;
  found: Item[];
  at: number;
  isSure: boolean;
}

export interface SuggestionRules<Item> {
  sign: string;
  asked: (before: string) => string | null;
  find: (asked: string) => Item[];
  isSure: (asked: string) => boolean;
}

export abstract class Suggestions<Item> extends Store<Suggested<Item>> {
  #field: () => MessageField;
  #rules: SuggestionRules<Item>;
  #closedAt = '';

  constructor(field: () => MessageField, rules: SuggestionRules<Item>) {
    super({ asked: null, found: [], at: 0, isSure: false });
    this.#field = field;
    this.#rules = rules;
  }

  abstract pick(item: Item): void;

  look = () => {
    const before = this.before();
    const asked = this.#rules.asked(before);
    if (asked === null) this.#closedAt = '';
    const isClosed =
      before.startsWith(this.#closedAt) && before.lastIndexOf(this.#rules.sign) < this.#closedAt.length;
    if (asked === null || isClosed) return this.close();
    this.set({ asked, found: this.#rules.find(asked), at: 0, isSure: this.#rules.isSure(asked) });
  };

  close = () => {
    if (this.state.asked !== null) this.set({ asked: null, found: [], at: 0, isSure: false });
  };

  press({ key }: { key: string }) {
    const { found, at, isSure } = this.state;
    const chosen = found[at];
    if (!chosen) return false;
    const step = STEPS[key];
    if (step) this.set({ ...this.state, at: (at + step + found.length) % found.length, isSure: true });
    else if (key === 'Escape') this.dismiss();
    else if (key === 'Tab' || (key === 'Enter' && isSure)) this.pick(chosen);
    else return false;
    return true;
  }

  protected before() {
    const { words, selection } = this.#field();
    const [from, to] = selection;
    return from === to ? words.slice(0, to) : '';
  }

  protected write(words: string) {
    const before = this.before();
    this.#field().replaceBefore(before.length - before.lastIndexOf(this.#rules.sign), words);
    this.dismiss();
  }

  protected dismiss() {
    this.#closedAt = this.before();
    this.close();
  }
}
