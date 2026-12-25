import { contextMenus } from '@/components/contextMenu/ContextMenus.ts';
import { mac } from '../bridge.ts';
import { foldCard } from '../card/cardActions.ts';
import { peek } from '../peek/Peek.ts';
import { movePeek } from '../peek/peekPointer.ts';
import { notch, USUAL_WIDTH } from '../state/NotchStore.ts';

const EDGE = 4;
const OPEN_MS = 110;
const STAY_MS = 4000;
const MENU_ROOM = { side: 28, top: 40, bottom: 28 };
const EYES = { x: { reach: 260, most: 2.2 }, y: { reach: 200, most: 1.8 } };

let isInteractive = false;
let opening: ReturnType<typeof setTimeout> | null = null;

function setInteractive(isOn: boolean) {
  if (isOn === isInteractive) return;
  isInteractive = isOn;
  mac().setInteractive(isOn);
}
function stopOpening() {
  if (opening) clearTimeout(opening);
  opening = null;
}

function isNearMenu({ clientX: x, clientY: y }: MouseEvent, menu: DOMRect | null) {
  if (!menu) return false;
  const { side, top, bottom } = MENU_ROOM;
  const isAcross = x >= menu.left - side && x <= menu.right + side;
  return isAcross && y >= menu.top - top && y <= menu.bottom + bottom;
}

function lookTowards(distance: number, { reach, most }: { reach: number; most: number }) {
  return `${(Math.max(-1, Math.min(1, distance / reach)) * most).toFixed(2)}px`;
}
function moveEyes({ clientX, clientY }: MouseEvent, panel: DOMRect) {
  const { style } = document.documentElement;
  style.setProperty('--ex', lookTowards(clientX - panel.left - panel.width / 2, EYES.x));
  style.setProperty('--ey', lookTowards(clientY - panel.top - 16, EYES.y));
}

function open() {
  opening = null;
  notch.change({ isHovering: true });
}
function leave() {
  stopOpening();
  if (!notch.state.isHovering) return;
  foldCard();
  notch.change({ isHovering: false, botView: null, isWeekOpen: false, cardWidth: USUAL_WIDTH });
}

function onMove(event: MouseEvent) {
  const panel = document.getElementById('notch')?.getBoundingClientRect();
  if (!panel) return;
  const { clientX: x, clientY: y } = event;
  const menu = contextMenus.rect();
  const isNear = isNearMenu(event, menu);
  const isOnPanel = x >= panel.left - EDGE && x <= panel.right + EDGE && y <= panel.bottom + EDGE;
  const isOver = isNear || isOnPanel;
  if (menu && !isOver) contextMenus.close();
  moveEyes(event, panel);
  const { view, isHovering, attentionUntil } = notch.state;
  if (isOver && view === 'ask')
    notch.change({ attentionUntil: Math.max(attentionUntil, Date.now() + STAY_MS) });
  if (view === 'closed' && !isHovering && !isNear) return setInteractive(movePeek({ x, y, panel, isOver }));
  if (!isOver && peek.wasJustOpened) return;
  if (!isOver) leave();
  else if (!isHovering) opening ??= setTimeout(open, OPEN_MS);
  setInteractive(isOver);
}

export function watchPointer() {
  document.addEventListener('mousemove', onMove);
}
