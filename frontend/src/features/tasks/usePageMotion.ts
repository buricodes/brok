import { useLayoutEffect, useRef } from 'react';
import type { Board } from '@shared/tasks.ts';
import { allRising, faceIn, pickerFaces, rowOf, type Page } from './motion/find.ts';
import { glide, placesOf, type Places } from './motion/glide.ts';
import { bounce, comeIn, comeInTogether, play, SLIDE } from './motion/play.ts';
import type { Tab } from './view.ts';

export function useBoardMotion(page: Page, board: Board | undefined, tab: Tab, landing: string | null) {
  const shown = useRef<Board | undefined>(undefined);
  const places = useRef<Places>(new Map());

  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = board;
    if (!page.current || !board || before === board) return;
    if (!before) return arrive(page.current);
    const changes = changesBetween(before, board);
    if (tab === 'open') glide(page.current, places.current, changes.moved, landing);
    for (const id of changes.passedOn) bounce(faceIn(rowOf(page.current, id)), 20);
  }, [page, board, tab, landing]);

  return {
    rememberPlaces: () => {
      if (page.current) places.current = placesOf(page.current);
    },
  };
}

function arrive(page: Element) {
  comeInTogether(allRising(page), 0, 22, 34);
  pickerFaces(page).forEach((face, place) => bounce(face, 12, 200 + place * 60));
}

function changesBetween(before: Board, after: Board) {
  const old = new Map(before.tasks.map(task => [task.id, task]));
  const known = after.tasks.filter(task => old.has(task.id));
  return {
    moved: new Set(known.filter(task => old.get(task.id)?.state !== task.state).map(({ id }) => id)),
    passedOn: known.filter(task => old.get(task.id)?.agentId !== task.agentId).map(({ id }) => id),
  };
}

export function useTabMotion(page: Page, list: Page, tab: Tab) {
  const shown = useRef(tab);
  useLayoutEffect(() => {
    if (shown.current === tab || !page.current || !list.current) return;
    shown.current = tab;
    list.current.scrollTo({ top: 0 });
    const form = page.current.querySelectorAll('[data-hand-over]');
    comeInTogether([...form, ...allRising(page.current)], tab === 'done' ? 36 : -36, 0, 28);
  }, [page, list, tab]);
}

export function usePanelMotion(page: Page, column: Page, openTaskId: string | null) {
  const left = useRef<number | undefined>(undefined);
  const shown = useRef<string | null>(null);
  useLayoutEffect(() => {
    const now = column.current?.offsetWidth ? column.current.offsetLeft : undefined;
    const wasOpen = shown.current;
    if (!wasOpen !== !openTaskId && left.current !== undefined && now !== undefined && left.current !== now)
      play(column.current, [{ transform: `translateX(${left.current - now}px)` }, { transform: 'none' }], {
        duration: 420,
        easing: SLIDE,
      });
    if (openTaskId && !wasOpen)
      comeIn(page.current?.querySelector('[data-panel]'), 'translateX(16px)', { duration: 260 });
    if (openTaskId && wasOpen && wasOpen !== openTaskId)
      bounce(faceIn(page.current?.querySelector('[data-panel-top]')), 9);
    left.current = now;
    shown.current = openTaskId;
  });
}
