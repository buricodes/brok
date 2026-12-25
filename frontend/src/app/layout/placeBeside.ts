import type { MenuSide } from '@/lib/windowActions.ts';

const GAP = 6;
const EDGE = 8;
const GROWS_FROM = { left: '14px', center: '50%', right: 'calc(100% - 14px)' };

export function placeBeside(menu: HTMLElement, anchor: Element, side: MenuSide) {
  const { left, right, top, bottom, width: anchorWidth } = anchor.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = menu;
  const wantedX = { left, center: left + anchorWidth / 2 - width / 2, right: right - width }[side];
  const fitsBelow = bottom + GAP + height <= innerHeight - EDGE;
  const y = fitsBelow ? bottom + GAP : top - height - GAP;
  menu.style.transformOrigin = `${GROWS_FROM[side]} ${y < top ? '100%' : '0'}`;
  menu.style.left = `${Math.max(EDGE, Math.min(innerWidth - width - EDGE, wantedX))}px`;
  menu.style.top = `${Math.max(EDGE, y)}px`;
}
