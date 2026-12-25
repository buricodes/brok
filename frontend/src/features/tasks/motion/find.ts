import type { RefObject } from 'react';

export type Page = RefObject<HTMLElement | null>;

const attribute = (name: string, value: string) => `[${name}="${CSS.escape(value)}"]`;

export const faceIn = (box: Element | null | undefined) => box?.querySelector('[data-face]');
export const allRising = (page: Element) => page.querySelectorAll('[data-list] [data-rises]');
export const allGliding = (page: Element) => page.querySelectorAll<HTMLElement>('[data-list] [data-glide]');
export const rowOf = (page: Element, id: string) =>
  page.querySelector<HTMLElement>(`[data-list] ${attribute('data-glide', id)}`);
export const crewFace = (page: Element, botId: string) =>
  page.querySelector(`[data-crew] ${attribute('data-face', botId)}`);
export const pickerFaces = (page: Element) => page.querySelectorAll('[data-picker] [data-face]');
export const pickerFace = (page: Element, botId: string) =>
  page.querySelector(`[data-picker] ${attribute('data-face', botId)}`);

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function boxIn(page: Element, element: Element): Box {
  const outer = page.getBoundingClientRect();
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left - outer.left, y: top - outer.top, width, height };
}

export const middleOf = ({ x, y, width, height }: Box) => ({ x: x + width / 2, y: y + height / 2 });

export const focusOn = (page: Page, field: string) =>
  page.current?.querySelector<HTMLElement>(field)?.focus();
