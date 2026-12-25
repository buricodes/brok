export interface Point {
  x: number;
  y: number;
}
export interface Moving extends Point {
  speedX: number;
  speedY: number;
}
export interface Frame {
  time: number;
  passed: number;
  isStill: boolean;
}

export const atRest = ({ x, y }: Point): Moving => ({ x, y, speedX: 0, speedY: 0 });

export function pull(point: Moving, to: Point, stiffness: number, damping: number, passed: number) {
  point.speedX += ((to.x - point.x) * stiffness - point.speedX * damping) * passed;
  point.speedY += ((to.y - point.y) * stiffness - point.speedY * damping) * passed;
  point.x += point.speedX * passed;
  point.y += point.speedY * passed;
}

export const towards = (value: number, to: number, rate: number, { passed, isStill }: Frame) =>
  value + (to - value) * (isStill ? 1 : 1 - Math.exp(-passed * rate));
