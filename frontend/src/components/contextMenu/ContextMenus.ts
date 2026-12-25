import type { ReactNode } from 'react';
import { Store } from '@/lib/Store.ts';

export interface MenuItem {
  label: string;
  icon?: string;
  hint?: string;
  face?: ReactNode;
  risky?: boolean;
  off?: boolean;
  subTitle?: string;
  sub?: () => MaybeItem[];
  run?: () => unknown;
}
export type MaybeItem = MenuItem | null | undefined | false | '';

export interface MenuContent {
  title?: string;
  items: MaybeItem[];
}

export type WayOut = 'left' | 'chosen' | 'replaced';

export interface MenuRequest extends MenuContent {
  x: number;
  y: number;
  face?: ReactNode;
  onError?: (problem: unknown) => void;
  onClose?: (way: WayOut) => void;
}

export interface OpenedMenu {
  id: number;
  request: MenuRequest;
  from: Element | null;
  wayOut: WayOut | null;
}

export class ContextMenus extends Store<OpenedMenu[]> {
  #latestId = 0;
  #elements = new Map<number, HTMLElement>();

  constructor() {
    super([]);
  }

  get #open() {
    return this.state.find(({ wayOut }) => !wayOut);
  }

  isOpen = () => !!this.#open;

  rect() {
    const menu = this.#open;
    return (menu && this.#elements.get(menu.id)?.getBoundingClientRect()) ?? null;
  }

  open(request: MenuRequest) {
    const from = this.#open?.from ?? document.activeElement;
    this.close('replaced');
    this.set([...this.state, { id: ++this.#latestId, request, from, wayOut: null }]);
  }

  close(wayOut: WayOut = 'left') {
    const menu = this.#open;
    if (!menu) return;
    this.set(this.state.map(each => (each === menu ? { ...menu, wayOut } : each)));
    menu.request.onClose?.(wayOut);
  }

  remove(id: number) {
    this.set(this.state.filter(menu => menu.id !== id));
  }

  hold(id: number, element: HTMLElement) {
    this.#elements.set(id, element);
    return () => void this.#elements.delete(id);
  }
}

export const contextMenus = new ContextMenus();
