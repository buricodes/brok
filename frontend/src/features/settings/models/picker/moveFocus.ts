import type { KeyboardEvent } from 'react';

const OPTIONS = '[data-options]';
const ENABLED = 'button:not(:disabled)';

export const firstOption = (panel: HTMLElement) => panel.querySelector<HTMLElement>(`${OPTIONS} ${ENABLED}`);

function neighbour(list: Element, from: Element, step: number) {
  const buttons = [...list.querySelectorAll<HTMLElement>(ENABLED)];
  const at = buttons.findIndex(button => button === from);
  return buttons[(at + step + buttons.length) % buttons.length];
}

function goal({ key, currentTarget: panel, target }: KeyboardEvent<HTMLElement>) {
  if (!(target instanceof HTMLElement)) return undefined;
  const list = target.closest('[data-list]');
  if (!list) return undefined;
  if (key === 'ArrowDown') return neighbour(list, target, 1);
  if (key === 'ArrowUp') return neighbour(list, target, -1);
  if (target instanceof HTMLInputElement) return undefined;
  if (key === 'ArrowLeft') return panel.querySelector<HTMLElement>('[aria-pressed=true]');
  return key === 'ArrowRight' ? firstOption(panel) : undefined;
}

export function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const next = goal(event);
  if (!next) return;
  event.preventDefault();
  event.stopPropagation();
  next.focus();
}
