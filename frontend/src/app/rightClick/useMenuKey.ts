import { useEffect } from 'react';
import { contextMenus } from '@/components/contextMenu/ContextMenus.ts';
import { noteProblem } from '../state/note.ts';
import { ROW_SELECTOR, rowMenu } from './rowMenus.ts';

const FROM_THE_EDGE = 40;

const isMenuKey = ({ key, shiftKey }: KeyboardEvent) => key === 'ContextMenu' || (shiftKey && key === 'F10');
const lineOf = (row: Element) => row.querySelector(':scope > [data-row-line]') ?? row;

function open(event: KeyboardEvent) {
  const { target } = event;
  if (!isMenuKey(event) || !(target instanceof HTMLElement)) return;
  const row = target.closest(ROW_SELECTOR);
  if (!row) return;
  const { left, top, height } = lineOf(row).getBoundingClientRect();
  const point = { x: left + FROM_THE_EDGE, y: top + height / 2 };
  const menu = rowMenu(row, point);
  if (!menu) return;
  event.preventDefault();
  event.stopPropagation();
  const onClose = () => target.isConnected && target.focus({ preventScroll: true });
  contextMenus.open({ ...point, ...menu, onError: noteProblem, onClose });
}

export function useMenuKey() {
  useEffect(() => {
    document.addEventListener('keydown', open);
    return () => document.removeEventListener('keydown', open);
  }, []);
}
