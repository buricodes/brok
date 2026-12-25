import type { Area } from './bridge.ts';

export const PAD = 6;
const NEAR_LEFT = 160;
export const NEAR_TOP = 120;
const HEAD = 13;
const HEAD_ANGLE = 0.5;

const wobble = (size = 2.2) => (Math.random() - 0.5) * size;

export function boxLine({ x, y, w, h }: Area) {
  const left = x - PAD;
  const top = y - PAD;
  const right = x + w + PAD;
  const bottom = y + h + PAD;
  const corner = Math.min(14, (bottom - top) / 3);
  return [
    `M${left + corner + wobble()} ${top + wobble()}`,
    `L${right - corner + wobble()} ${top + wobble()}`,
    `Q${right} ${top} ${right + wobble()} ${top + corner}`,
    `L${right + wobble()} ${bottom - corner}`,
    `Q${right} ${bottom} ${right - corner} ${bottom + wobble()}`,
    `L${left + corner} ${bottom + wobble()}`,
    `Q${left} ${bottom} ${left + wobble()} ${bottom - corner}`,
    `L${left + wobble()} ${top + corner}`,
    `Q${left} ${top} ${left + corner + 8} ${top + wobble(4)}`,
  ].join(' ');
}

export function underLine({ x, y, w, h }: Area) {
  const bottom = y + h + 4;
  const middle = `${x + w / 2} ${bottom + 3 + wobble(3)}`;
  return `M${x - 2} ${bottom + wobble()} Q${middle} ${x + w + 2} ${bottom - 1 + wobble()}`;
}

export function arrowLines({ x, y, w, h }: Area) {
  const isFromLeft = x > NEAR_LEFT;
  const isFromBelow = y < NEAR_TOP;
  const start = {
    x: isFromLeft ? x - 110 : x + w + 110,
    y: isFromBelow ? y + h + 70 : y - 70,
  };
  const end = { x: isFromLeft ? x - 6 : x + w + 6, y: y + h / 2 };
  const middle = {
    x: (start.x + end.x) / 2 + (isFromLeft ? -10 : 10),
    y: isFromBelow ? Math.max(start.y, end.y) + 18 : Math.min(start.y, end.y) - 18,
  };
  const angle = Math.atan2(end.y - middle.y, end.x - middle.x);
  const side = (turn: number) =>
    `M${end.x} ${end.y} L${end.x - HEAD * Math.cos(angle + turn)} ${end.y - HEAD * Math.sin(angle + turn)}`;
  return {
    body: `M${start.x} ${start.y} Q${middle.x} ${middle.y} ${end.x} ${end.y}`,
    head: `${side(HEAD_ANGLE)} ${side(-HEAD_ANGLE)}`,
    start,
  };
}
