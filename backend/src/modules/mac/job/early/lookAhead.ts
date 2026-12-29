import { isSameWords } from './hearing.ts';
import { isForTheMac } from './isForTheMac.ts';

const LEAST_WORDS = 3;
const NEW_WORDS = 5;
const MOST_CHECKS = 6;

const countWords = (said: string) => said.split(/\s+/).filter(Boolean).length;

export class LookAhead {
  readonly turn: string;
  #lastHeard = '';
  #asked = '';
  #answer: Promise<boolean> = Promise.resolve(false);
  #isAsking = false;
  #checks = 0;

  constructor(turn: string) {
    this.turn = turn;
  }

  hear(said: string, onWanted: () => void) {
    const hasPaused = said === this.#lastHeard;
    this.#lastHeard = said;
    if (!this.#isWorthAsking(said, hasPaused)) return;
    this.#checks++;
    this.#isAsking = true;
    this.#asked = said;
    this.#answer = isForTheMac(said);
    void this.#answer.then(isWanted => {
      this.#isAsking = false;
      if (isWanted) onWanted();
    });
  }

  answerFor(said: string) {
    return this.#asked && isSameWords(this.#asked, said) ? this.#answer : null;
  }

  #isWorthAsking(said: string, hasPaused: boolean) {
    if (this.#isAsking || this.#checks >= MOST_CHECKS || isSameWords(said, this.#asked)) return false;
    const words = countWords(said);
    return words >= LEAST_WORDS && (hasPaused || words - countWords(this.#asked) >= NEW_WORDS);
  }
}
