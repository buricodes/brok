import { wordsOf } from '@/lib/saving.ts';
import { Store } from '@/lib/Store.ts';

const SHOWN_MS = 2800;

class Note extends Store<{ words: string; isShown: boolean }> {
  #timer = 0;

  constructor() {
    super({ words: '', isShown: false });
  }

  show(words: string) {
    this.set({ words, isShown: true });
    clearTimeout(this.#timer);
    this.#timer = window.setTimeout(() => this.set({ words, isShown: false }), SHOWN_MS);
  }
}

export const noteStore = new Note();
export const note = (words: string) => noteStore.show(words);
export const noteProblem = (problem: unknown) => note(wordsOf(problem) || 'That did not work');

export async function attempt(action: () => unknown) {
  try {
    await action();
  } catch (problem) {
    noteProblem(problem);
  }
}

export const PART_STOPPED = 'This part of Brok stopped working. Nothing you saved is lost.';
