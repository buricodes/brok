import { useEffect } from 'react';
import { contextMenus } from '@/components/contextMenu/ContextMenus.ts';
import { menuStore } from '../state/menu.ts';
import { noteProblem } from '../state/note.ts';
import { menuFor } from './menuFor.ts';

const FROM_THE_EDGE = 40;

function pointOf({ clientX, clientY }: MouseEvent, target: Element) {
  if (clientX || clientY) return { x: clientX, y: clientY };
  const { left, top, width, height } = target.getBoundingClientRect();
  return { x: left + Math.min(FROM_THE_EDGE, width / 2), y: top + height / 2 };
}

function open(event: MouseEvent) {
  const { target } = event;
  if (!(target instanceof Element) || target.closest('iframe')) return;
  const point = pointOf(event, target);
  const menu = menuFor(target, point);
  if (!menu) return;
  event.preventDefault();
  menuStore.close();
  contextMenus.open({ ...point, ...menu, onError: noteProblem });
}

export function useRightClick() {
  useEffect(() => {
    addEventListener('contextmenu', open);
    return () => removeEventListener('contextmenu', open);
  }, []);
}
