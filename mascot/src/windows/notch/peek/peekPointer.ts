import { notch } from '../state/NotchStore.ts';
import { NOTCH_HEIGHT } from './dipShape.ts';
import { openPeek } from './openPeek.ts';
import { peek } from './Peek.ts';
import { botInKey, peekInk } from './peekWords.ts';

const FIRST_MS = 70;
const OPEN_MS = 240;
const LEAVE_MS = 170;
const MIDDLE_MS = { usual: 110, withEars: 180, whilePeeking: 320 };
const EAR_ROOM = 6;

export interface PointerPlace {
  x: number;
  y: number;
  panel: DOMRect;
  isOver: boolean;
}

let planned = '';
let timer: ReturnType<typeof setTimeout> | undefined;

function plan(name: string, ms = 0, job?: () => void) {
  if (planned === name) return;
  planned = name;
  clearTimeout(timer);
  if (!job) return;
  timer = setTimeout(() => {
    planned = '';
    job();
  }, ms);
}
export function stopPeeking() {
  plan('');
  peek.close();
}

const ears = () => [...document.querySelectorAll<HTMLElement>('#notch [data-peek]')];

function earAt({ x, y, panel }: PointerPlace) {
  if (y > panel.top + NOTCH_HEIGHT + 2) return null;
  for (const ear of ears()) {
    const key = ear.dataset.peek ?? '';
    const { left, right } = ear.getBoundingClientRect();
    const room = botInKey(key) ? 0 : EAR_ROOM;
    if (x >= left - room && x <= right + room) return { key, x: (left + right) / 2 };
  }
  return null;
}
function openMiddle() {
  stopPeeking();
  notch.change({ isHovering: true });
}

export function movePeek(place: PointerPlace) {
  const { x, y, panel, isOver } = place;
  const ear = earAt(place);
  if (ear && peekInk(notch.state, ear.key)) {
    if (peek.key === ear.key) plan(`on ${ear.key}`);
    else plan(`to ${ear.key}`, peek.key ? 0 : FIRST_MS, () => peek.show(ear, panel.width));
    return true;
  }
  const { key } = peek;
  if (peek.holds(x, y, panel.top)) {
    plan(`in ${key}`, OPEN_MS, () => openPeek(key));
    return true;
  }
  if (isOver) {
    const usual = ears().length ? MIDDLE_MS.withEars : MIDDLE_MS.usual;
    plan('middle', key ? MIDDLE_MS.whilePeeking : usual, openMiddle);
    return true;
  }
  if (key) {
    plan('off', LEAVE_MS, stopPeeking);
    return true;
  }
  plan('');
  return false;
}
