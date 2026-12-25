import type { ReactNode } from 'react';
import type { MenuSide } from '@/lib/windowActions.ts';
import { Store } from '@/lib/Store.ts';

export interface MenuState {
  anchor: Element | null;
  content: ReactNode;
  side: MenuSide;
  isOpen: boolean;
}

class MenuStore extends Store<MenuState> {
  constructor() {
    super({ anchor: null, content: null, side: 'left', isOpen: false });
  }

  open = (anchor: Element, content: ReactNode, side: MenuSide = 'left') =>
    this.set({ anchor, content, side, isOpen: true });

  toggle = (anchor: Element, content: ReactNode, side?: MenuSide) => {
    if (this.state.isOpen && this.state.anchor === anchor) this.close();
    else this.open(anchor, content, side);
  };

  close = () => {
    if (this.state.isOpen) this.set({ ...this.state, isOpen: false });
  };
}

export const menuStore = new MenuStore();
