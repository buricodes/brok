import type { Point } from './motion.ts';

const STRANDS = 5;
const MIDDLE_STRAND = 2;
const STEPS = 40;
const THICKNESS = 24;

export interface Rope {
  from: Point;
  to: Point;
  sag: number;
  shake: number;
  side: 0 | 1;
  time: number;
}
type LooseEnd = 'from' | 'to';

export function pointOn(rope: Rope, at: number, strand = MIDDLE_STRAND, loose?: LooseEnd): Point {
  const { from, to, sag, shake, side, time } = rope;
  const flow = side ? time : -time;
  const bow = Math.sin(Math.PI * at);
  const tremble = (Math.sin(at * 20 + flow * 19) + Math.sin(at * 37 + flow * 31) * 0.4) * shake * THICKNESS;
  const breath = Math.sin(at * 5 + time * 1.6 + side * 2) * 2;
  const twist =
    Math.sin(at * 11 + strand * 1.26 + flow * 2.2) *
    (THICKNESS * 0.17 + shake * THICKNESS * 0.5) *
    bow ** 0.7;
  const spread = loose ? (loose === 'to' ? at : 1 - at) ** 5 : 0;
  const split = (strand - MIDDLE_STRAND) * spread * THICKNESS * 0.3;
  return {
    x: from.x + (to.x - from.x) * at + split * 0.7,
    y:
      from.y +
      (to.y - from.y) * (at * at * (3 - 2 * at)) +
      sag * 4 * at * (1 - at) +
      bow * (tremble + breath) +
      twist +
      split * 0.4,
  };
}

export function braid(rope: Rope, loose?: LooseEnd) {
  let path = '';
  for (let strand = 0; strand < STRANDS; strand++)
    for (let step = 0; step <= STEPS; step++) {
      const { x, y } = pointOn(rope, step / STEPS, strand, loose);
      path += `${step ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
  return path;
}
