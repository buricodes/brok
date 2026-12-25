import { Store } from '@/lib/Store.ts';

class FindStore extends Store<{ isOpen: boolean; opening: number; drawing: number }> {
  constructor() {
    super({ isOpen: false, opening: 0, drawing: 0 });
  }

  open = () => this.set({ ...this.state, isOpen: true, opening: this.state.opening + 1 });
  close = () => this.set({ ...this.state, isOpen: false });
  chatIsDrawn = () => {
    if (this.state.isOpen) this.set({ ...this.state, drawing: this.state.drawing + 1 });
  };
}

export const findStore = new FindStore();
