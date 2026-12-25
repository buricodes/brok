import { Store } from '@/lib/Store.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { wait } from '@/lib/wait.ts';

export type Tab = 'open' | 'done';

interface View {
  tab: Tab;
  openTaskId: string | null;
}

export class TasksView extends Store<View> {
  constructor() {
    super({ tab: 'open', openTaskId: null });
  }
  showTab = (tab: Tab) => this.set({ ...this.state, tab });
  openTask = (openTaskId: string | null) => this.set({ ...this.state, openTaskId });
}

interface Draft {
  text: string;
  botId: string | null;
}

const LETTERS_AT_ONCE = 2;
const TYPING_PAUSE = 18;

export class NewTaskDraft extends Store<Draft> {
  #typing = 0;

  constructor() {
    super({ text: '', botId: null });
  }
  chooseBot = (botId: string | null) => this.set({ ...this.state, botId });
  stopTyping = () => void this.#typing++;
  clear() {
    this.stopTyping();
    this.set({ text: '', botId: null });
  }
  write(text: string) {
    this.stopTyping();
    this.#show(text);
  }
  async typeOut(text: string) {
    const typing = ++this.#typing;
    if (prefersLessMotion()) return this.#show(text);
    for (let end = LETTERS_AT_ONCE; end <= text.length + 1; end += LETTERS_AT_ONCE) {
      if (typing !== this.#typing) return;
      this.#show(text.slice(0, end));
      await wait(TYPING_PAUSE);
    }
  }
  #show = (text: string) => this.set({ ...this.state, text });
}

export const newTask = new NewTaskDraft();
