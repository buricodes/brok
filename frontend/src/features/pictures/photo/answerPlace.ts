import type { CSSProperties } from 'react';
import type { PhotoSpot } from '@shared/photoAsk.ts';

const NARROWEST = 220;
const WIDEST = 300;
const GAP = 22;
const EDGE = 18;

const percent = (share: number) => `${share * 100}%`;

export function answerPlace({ x, y, size }: PhotoSpot, width: number): CSSProperties | null {
  const isRight = x < 0.5;
  const edge = isRight ? x + size / 2 : 1 - x + size / 2;
  const room = (1 - edge) * width - GAP - EDGE;
  if (room < NARROWEST) return null;
  return {
    [isRight ? 'left' : 'right']: `calc(${percent(edge)} + ${GAP}px)`,
    top: percent(y),
    width: Math.min(WIDEST, room),
    transform: `translateY(-${percent(y)})`,
  };
}

export const spotPlace = ({ x, y, size }: PhotoSpot): CSSProperties => ({
  left: percent(x),
  top: percent(y),
  width: percent(size),
});
