import type { Step } from '../types.ts';

const IN_CALL = 1;
const IN_LIST = 2;
const DOING = /^\s*\{\s*"doing"\s*:\s*("(?:[^"\\]|\\.)*")/;

export class StepReader {
  #text = '';
  #at = 0;
  #depth = 0;
  #isInString = false;
  #isEscaped = false;
  #stringFrom = 0;
  #lastString = '';
  #isInSteps = false;
  #stepFrom = 0;

  get doing(): string {
    const [, quoted] = DOING.exec(this.#text) || [];
    return quoted ? JSON.parse(quoted) : '';
  }

  read(part: string): Step[] {
    this.#text += part;
    const steps: Step[] = [];
    for (; this.#at < this.#text.length; this.#at++) {
      const step = this.#take(this.#text[this.#at]!);
      if (step) steps.push(step);
    }
    return steps;
  }

  #take(letter: string): Step | null {
    if (this.#isInString) this.#takeInString(letter);
    else if (letter === '"') {
      this.#isInString = true;
      this.#stringFrom = this.#at + 1;
    } else if (letter === '{' || letter === '[') this.#open(letter);
    else if (letter === '}' || letter === ']') return this.#close();
    return null;
  }

  #takeInString(letter: string) {
    if (this.#isEscaped) this.#isEscaped = false;
    else if (letter === '\\') this.#isEscaped = true;
    else if (letter === '"') {
      this.#isInString = false;
      if (this.#depth === IN_CALL) this.#lastString = this.#text.slice(this.#stringFrom, this.#at);
    }
  }

  #open(letter: string) {
    if (letter === '[' && this.#depth === IN_CALL && this.#lastString === 'steps') this.#isInSteps = true;
    if (letter === '{' && this.#depth === IN_LIST && this.#isInSteps) this.#stepFrom = this.#at;
    this.#depth++;
  }

  #close(): Step | null {
    this.#depth--;
    if (this.#depth === IN_CALL) this.#isInSteps = false;
    if (this.#depth !== IN_LIST || !this.#isInSteps) return null;
    return JSON.parse(this.#text.slice(this.#stepFrom, this.#at + 1));
  }
}
