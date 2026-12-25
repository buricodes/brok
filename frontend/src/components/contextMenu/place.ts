export const MENU_WIDTH = 248;
const EDGE = 8;
const LIFT = 26;

export interface Point {
  x: number;
  y: number;
}
export interface Lean {
  isLeft: boolean;
  isUp: boolean;
}

export const leanFrom = ({ x, y }: Point, height: number): Lean => ({
  isLeft: x + MENU_WIDTH + EDGE > innerWidth,
  isUp: y + height + EDGE > innerHeight && y - height > EDGE,
});

export function placeMenu(root: HTMLElement, inner: HTMLElement, point: Point, lean: Lean, hasFace: boolean) {
  const height = inner.offsetHeight;
  const top = EDGE + (hasFace ? LIFT : 0);
  const wantedX = lean.isLeft ? point.x - MENU_WIDTH : point.x;
  const wantedY = lean.isUp ? point.y - height : point.y;
  const x = Math.max(EDGE, Math.min(innerWidth - MENU_WIDTH - EDGE, wantedX));
  const y = Math.max(top, Math.min(innerHeight - height - EDGE, wantedY));
  root.style.left = `${x}px`;
  root.style.top = `${y}px`;
  inner.style.transformOrigin = `${point.x - x}px ${point.y - y}px`;
}
