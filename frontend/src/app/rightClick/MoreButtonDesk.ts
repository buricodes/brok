import { contextMenus } from '@/components/contextMenu/ContextMenus.ts';
import type { Point } from '@/components/contextMenu/place.ts';
import { Store } from '@/lib/Store.ts';
import { noteProblem } from '../state/note.ts';
import { lineOf, placeFor, type ButtonPlace } from './moreButtonPlace.ts';
import { ROW_SELECTOR, rowMenu } from './rowMenus.ts';

const LEAVING_MS = 140;
const BELOW = 4;
const FROM_THE_EDGE = 40;
const HIDDEN: ButtonPlace = { isShown: false, isInside: false, left: 0, top: 0 };

const rowAt = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>(ROW_SELECTOR) : null;
const isMenuKey = ({ key, shiftKey }: KeyboardEvent) => key === 'ContextMenu' || (shiftKey && key === 'F10');

export class MoreButtonDesk extends Store<{ place: ButtonPlace; isMenuOpen: boolean }> {
  #button: HTMLElement | null = null;
  #row: HTMLElement | null = null;
  #leaving = 0;

  constructor() {
    super({ place: HIDDEN, isMenuOpen: false });
  }

  watch(button: HTMLElement) {
    this.#button = button;
    const leaving = new AbortController();
    const { signal } = leaving;
    document.addEventListener('pointerover', this.#point, { signal });
    document.addEventListener('pointerdown', this.#pressed, { signal });
    document.documentElement.addEventListener('pointerleave', this.#leaveSoon, { signal });
    document.addEventListener('scroll', this.#scroll, { signal, capture: true, passive: true });
    addEventListener('resize', this.#hide, { signal });
    document.addEventListener('keydown', this.#press, { signal });
    return () => leaving.abort();
  }

  openMenu() {
    if (!this.#row?.isConnected || !this.#button) return this.#hide();
    const { left, bottom } = this.#button.getBoundingClientRect();
    this.#openAt(this.#row, { x: left, y: bottom + BELOW });
  }

  #point = ({ target, pointerType, buttons }: PointerEvent) => {
    if (pointerType === 'touch' || buttons) return;
    const row = rowAt(target);
    if (row) this.#show(row);
    else if (target instanceof Node && this.#button?.contains(target)) clearTimeout(this.#leaving);
    else if (this.#row) this.#leaveSoon();
  };

  #pressed = ({ target }: PointerEvent) => {
    const isOwnButton = target instanceof Node && this.#button?.contains(target);
    if (!isOwnButton && !this.state.isMenuOpen) this.#hide();
  };

  #scroll = () => {
    if (this.#row && !this.state.isMenuOpen) this.#hide();
  };

  #press = (event: KeyboardEvent) => {
    const row = isMenuKey(event) && rowAt(event.target);
    if (!row) return;
    const { left, top, height } = lineOf(row).getBoundingClientRect();
    if (!this.#openAt(row, { x: left + FROM_THE_EDGE, y: top + height / 2 }, event.target)) return;
    event.preventDefault();
    event.stopPropagation();
  };

  #show(row: HTMLElement) {
    clearTimeout(this.#leaving);
    if (this.state.isMenuOpen) return;
    const place = placeFor(row);
    if (!place) return this.#hide();
    this.#row = row;
    this.set({ ...this.state, place });
  }

  #hide = () => {
    clearTimeout(this.#leaving);
    this.#row = null;
    this.set({ ...this.state, place: { ...this.state.place, isShown: false } });
  };

  #leaveSoon = () => {
    clearTimeout(this.#leaving);
    if (!this.state.isMenuOpen) this.#leaving = window.setTimeout(this.#hide, LEAVING_MS);
  };

  #openAt(row: HTMLElement, point: Point, from: EventTarget | null = null) {
    const menu = rowMenu(row, point);
    if (!menu) return false;
    const closed = () => {
      this.set({ ...this.state, isMenuOpen: false });
      if (!this.#button?.matches(':hover')) this.#leaveSoon();
      if (from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true });
    };
    contextMenus.open({ ...point, ...menu, onError: noteProblem, onClose: closed });
    this.set({ ...this.state, isMenuOpen: true });
    return true;
  }
}
