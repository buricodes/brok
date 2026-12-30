const plain = (words: string) =>
  words
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export const isSameWords = (one: string, other: string) => plain(one) === plain(other);

export class Hearing {
  said: string;
  told = '';
  isOver = false;
  lastHeardAt = Date.now();
  #waiting: (() => void)[] = [];

  constructor(said: string) {
    this.said = said;
  }

  get hasNews() {
    return !isSameWords(this.said, this.told) || (this.isOver && !this.#isWholeTold);
  }

  get newWords() {
    const [said, told] = [plain(this.said), plain(this.told)];
    return said.startsWith(told) ? said.slice(told.length).trim() : said;
  }

  #isWholeTold = false;

  hear(said: string) {
    if (this.isOver) return;
    this.said = said;
    this.lastHeardAt = Date.now();
    this.#wake();
  }

  finish(said: string) {
    if (said) this.said = said;
    this.isOver = true;
    this.#wake();
  }

  tell() {
    this.told = this.said;
    this.#isWholeTold = this.isOver;
    return this.isOver
      ? `They have finished speaking. Their whole request: "${this.said}"\nThat is your goal. If something you opened turns out to be wrong, go to the right place instead.`
      : `They are still speaking. So far: "${this.said}"`;
  }

  waitForNews(signal: AbortSignal) {
    return this.#waitUntil(() => this.hasNews, signal);
  }

  waitForWhole(signal: AbortSignal) {
    return this.#waitUntil(() => this.isOver, signal);
  }

  async #waitUntil(isReady: () => boolean, signal: AbortSignal) {
    const wake = () => this.#wake();
    signal.addEventListener('abort', wake);
    while (!isReady() && !signal.aborted) await new Promise<void>(resolve => this.#waiting.push(resolve));
    signal.removeEventListener('abort', wake);
  }

  #wake() {
    for (const resolve of this.#waiting.splice(0)) resolve();
  }
}
