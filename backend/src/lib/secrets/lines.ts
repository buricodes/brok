import { hideSecrets } from './hide.ts';

const KEY_STARTS = /-----BEGIN [A-Z ]*PRIVATE KEY/g;
const KEY_ENDS = /-----END [A-Z ]*PRIVATE KEY(?: BLOCK)?-----/;
const LONGEST_HELD = 64_000;

export class LineHider {
  readonly #known: string[];
  #held = '';

  constructor(known: string[]) {
    this.#known = known;
  }

  add(text: string) {
    this.#held += text;
    const end = this.#endOfWholeLines();
    if (end < 0) return '';
    const whole = this.#held.slice(0, end);
    this.#held = this.#held.slice(end);
    return hideSecrets(whole, this.#known);
  }

  rest() {
    const left = this.#held;
    this.#held = '';
    return hideSecrets(left, this.#known);
  }

  #endOfWholeLines() {
    if (this.#held.length > LONGEST_HELD) return this.#held.length;
    const lastLine = this.#held.lastIndexOf('\n') + 1;
    const keyAt = [...this.#held.matchAll(KEY_STARTS)].at(-1)?.index ?? -1;
    if (keyAt < 0 || KEY_ENDS.test(this.#held.slice(keyAt, lastLine))) return lastLine || -1;
    return this.#held.lastIndexOf('\n', keyAt) + 1 || -1;
  }
}
