import type { ReactNode } from 'react';
import { Store } from '@/lib/Store.ts';

const FADING_MS = 200;

export interface DialogState {
  name: string;
  content: ReactNode;
  opening: number;
  isOpen: boolean;
}

class DialogStore extends Store<DialogState> {
  #focusBefore: Element | null = null;
  #fading = 0;

  constructor() {
    super({ name: '', content: null, opening: 0, isOpen: false });
  }

  isShowing = (name: string) => this.state.isOpen && this.state.name === name;

  open(name: string, content: ReactNode) {
    clearTimeout(this.#fading);
    if (!this.state.isOpen) this.#focusBefore = document.activeElement;
    this.set({ name, content, opening: this.state.opening + 1, isOpen: true });
  }

  close = () => {
    if (!this.state.isOpen) return;
    finishTyping();
    this.set({ ...this.state, isOpen: false });
    if (this.#focusBefore instanceof HTMLElement) this.#focusBefore.focus({ preventScroll: true });
    this.#focusBefore = null;
    this.#fading = window.setTimeout(() => this.set({ ...this.state, name: '', content: null }), FADING_MS);
  };
}

export function finishTyping() {
  const field = document.activeElement;
  if (field instanceof HTMLElement && field.matches('input, textarea, select')) field.blur();
}

export const dialogStore = new DialogStore();
