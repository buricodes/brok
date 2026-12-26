import { TILES } from '../actions/foldAway.ts';

export interface ButtonPlace {
  isShown: boolean;
  isInside: boolean;
  left: number;
  top: number;
}

const ROOM_NEEDED = 40;
const HALF_BUTTON = 16;
const FROM_THE_END = 38;
const BESIDE_THE_PIN = 74;

export const lineOf = (row: Element) => row.querySelector(':scope > [data-row-line]') ?? row;

function edgeAround(row: HTMLElement) {
  const pane = row.closest('#side, aside, nav') ?? row.offsetParent;
  return Math.min(innerWidth, pane?.getBoundingClientRect().right || innerWidth);
}

export function placeFor(row: HTMLElement): ButtonPlace | null {
  if (row.matches('[data-pin]')) return null;
  const line = lineOf(row).getBoundingClientRect();
  if (!line.width || line.bottom < 0 || line.top > innerHeight) return null;
  const isTile = row.matches(TILES);
  const fitsOutside = line.right + ROOM_NEEDED <= edgeAround(row);
  const isInside = isTile || row.matches('[data-agent]') || !fitsOutside;
  const inset = row.matches('[data-library-tile]') ? BESIDE_THE_PIN : FROM_THE_END;
  return {
    isShown: true,
    isInside,
    left: isInside ? line.right - inset : line.right + 4,
    top: isTile ? line.top + 6 : line.top + line.height / 2 - HALF_BUTTON,
  };
}
