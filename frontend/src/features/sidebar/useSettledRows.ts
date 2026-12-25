import { useLayoutEffect, useRef, type RefObject } from 'react';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const GLIDE = { duration: 300, easing: 'cubic-bezier(.2,0,0,1)' };

function glideFrom(row: HTMLElement, distance: number) {
  if (!distance || prefersLessMotion()) return;
  row.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], GLIDE);
}

function placePill(pill: HTMLElement, open: HTMLElement | null) {
  const wasShown = pill.hasAttribute('data-shown');
  pill.toggleAttribute('data-shown', !!open);
  pill.toggleAttribute('data-gliding', wasShown);
  if (open)
    Object.assign(pill.style, { translate: `0 ${open.offsetTop}px`, height: `${open.offsetHeight}px` });
}

export function useSettledRows(
  list: RefObject<HTMLElement | null>,
  pill: RefObject<HTMLElement | null>,
  news: unknown,
) {
  const tops = useRef(new Map<HTMLElement, number>());

  useLayoutEffect(() => {
    if (!list.current || !pill.current) return;
    const rows = [...list.current.querySelectorAll<HTMLElement>('[data-agent]')];
    const before = tops.current;
    tops.current = new Map(rows.map(row => [row, row.offsetTop]));
    for (const [row, top] of tops.current) glideFrom(row, (before.get(row) ?? top) - top);
    placePill(pill.current, list.current.querySelector('[data-open]'));
  }, [list, pill, news]);
}
