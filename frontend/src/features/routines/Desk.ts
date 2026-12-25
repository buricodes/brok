import type { WatchDraft } from '@shared/watches.ts';
import { Store } from '@/lib/Store.ts';

const CLOSING_MS = 320;

export interface DeskState {
  openWatch: string;
  changing: string;
  stopping: string;
  openRoutine: string;
  closingRoutine: string;
  starting: string;
  signingIn: string;
  draft: WatchDraft | null;
  fault: string;
  isLooking: boolean;
}

const CLEAR: DeskState = {
  openWatch: '',
  changing: '',
  stopping: '',
  openRoutine: '',
  closingRoutine: '',
  starting: '',
  signingIn: '',
  draft: null,
  fault: '',
  isLooking: false,
};

export class Desk extends Store<DeskState> {
  constructor() {
    super(CLEAR);
  }

  change(change: Partial<DeskState>) {
    this.set({ ...this.state, ...change });
  }
  clear() {
    this.set(CLEAR);
  }
  toggleWatch(id: string) {
    this.change({ openWatch: this.state.openWatch === id ? '' : id, stopping: '', changing: '' });
  }
  toggleRoutine(id: string) {
    const closing = this.state.openRoutine;
    this.change({ closingRoutine: closing, openRoutine: closing === id ? '' : id });
    setTimeout(() => {
      const { closingRoutine, openRoutine } = this.state;
      if (closingRoutine && closingRoutine !== openRoutine) this.change({ closingRoutine: '' });
    }, CLOSING_MS);
  }
}

export const desk = new Desk();
