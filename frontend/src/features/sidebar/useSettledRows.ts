import { useLayoutEffect, useRef, type RefObject } from 'react';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const GLIDE = { duration: 300, easing: 'cubic-bezier(.2,0,0,1)' };

function glideFrom(row: HTMLElement, distance: number) {
  if (!distance || prefersLessMotion()) return;
  row.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], GLIDE);
}

const topsIn = (list: HTMLElement) =>
  new Map([...list.querySelectorAll<HTMLElement>('[data-agent]')].map(row => [row, row.offsetTop] as const));

function settlePill(pill: HTMLElement, open: HTMLElement | null) {
  const isSettled = !open || pill.style.translate === `0px ${open.offsetTop}px`;
  if (isSettled) return;
  placePill(pill, open);
  pill.removeAttribute('data-gliding');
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
    if (!list.current) return;
    const watcher = new ResizeObserver(() => {
      if (!list.current || !pill.current) return;
      tops.current = topsIn(list.current);
      settlePill(pill.current, list.current.querySelector('[data-open]'));
    });
    watcher.observe(list.current);
    return () => watcher.disconnect();
  }, [list, pill]);

  useLayoutEffect(() => {
    if (!list.current || !pill.current) return;
    const before = tops.current;
    tops.current = topsIn(list.current);
    for (const [row, top] of tops.current) glideFrom(row, (before.get(row) ?? top) - top);
    placePill(pill.current, list.current.querySelector('[data-open]'));
  }, [list, pill, news]);
}
