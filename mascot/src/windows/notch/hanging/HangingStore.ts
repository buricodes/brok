import { Store } from '@/lib/Store.ts';

const LEAVE_MS = 160;

export interface HangingLine<About> {
  id: number;
  about: About;
  isLeaving: boolean;
}
export interface HangingState<About> {
  lines: HangingLine<About>[];
  isShown: boolean;
}

export class HangingStore<About> extends Store<HangingState<About>> {
  #latestId = 0;

  constructor() {
    super({ lines: [], isShown: false });
  }

  add(about: About) {
    this.leave();
    const line = { id: ++this.#latestId, about, isLeaving: false };
    this.set({ lines: [...this.state.lines, line], isShown: true });
  }
  leave() {
    const { lines } = this.state;
    const leaving = new Set(lines.filter(({ isLeaving }) => !isLeaving).map(({ id }) => id));
    if (!leaving.size) return;
    this.set({ ...this.state, lines: lines.map(line => ({ ...line, isLeaving: true })) });
    setTimeout(() => {
      this.set({ ...this.state, lines: this.state.lines.filter(({ id }) => !leaving.has(id)) });
    }, LEAVE_MS);
  }
  hide() {
    if (this.state.isShown) this.set({ ...this.state, isShown: false });
  }
}
