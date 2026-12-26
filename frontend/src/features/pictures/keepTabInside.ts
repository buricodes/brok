import type { KeyboardEvent } from 'react';

export function keepTabInside(event: KeyboardEvent<HTMLElement>) {
  const box = event.currentTarget;
  const stops = [...box.querySelectorAll<HTMLElement>('button:not(:disabled),textarea,input:not(:disabled)')];
  const edge = event.shiftKey ? stops[0] : stops.at(-1);
  const active = document.activeElement;
  if (active !== edge && !(active === box && event.shiftKey)) return;
  event.preventDefault();
  (event.shiftKey ? stops.at(-1) : stops[0])?.focus();
}
