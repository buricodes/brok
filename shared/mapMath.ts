import type { Spot } from './handyCards.ts';

export const PIECE_SIZE = 256;
const DEEPEST = 16;
const FURTHEST = 2;

const MOST_WALKED_METRES = 6000;
const METRES_PER_DEGREE = 111_320;

export interface Point {
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}
export interface MapPiece extends Point {
  key: string;
  name: string;
}

export function pointOf({ lat, lng }: Spot, zoom: number): Point {
  const world = PIECE_SIZE * 2 ** zoom;
  const slope = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * world,
    y: (0.5 - Math.log((1 + slope) / (1 - slope)) / (4 * Math.PI)) * world,
  };
}

const spanOf = (values: number[]) => Math.max(...values) - Math.min(...values);

export function zoomFor(spots: Spot[], { width, height }: Size) {
  for (let zoom = DEEPEST; zoom > FURTHEST; zoom--) {
    const points = spots.map(spot => pointOf(spot, zoom));
    if (spanOf(points.map(({ x }) => x)) <= width && spanOf(points.map(({ y }) => y)) <= height) return zoom;
  }
  return FURTHEST;
}

const middle = (one: number, other: number) => (one + other) / 2;
export const between = (one: Point, other: Point) => ({
  x: middle(one.x, other.x),
  y: middle(one.y, other.y),
});

const pieceAt = (edge: number) => Math.floor(edge / PIECE_SIZE);

export function piecesFor(centres: Point[], zoom: number, { width, height }: Size) {
  const pieces = new Map<string, MapPiece>();
  const count = 2 ** zoom;
  for (const { x, y } of centres) {
    const last = { across: pieceAt(x + width / 2), down: Math.min(count - 1, pieceAt(y + height / 2)) };
    for (let across = pieceAt(x - width / 2); across <= last.across; across++)
      for (let down = Math.max(0, pieceAt(y - height / 2)); down <= last.down; down++) {
        const key = `${zoom}/${across}/${down}`;
        const name = `${zoom}/${((across % count) + count) % count}/${down}`;
        pieces.set(key, { key, name, x: across * PIECE_SIZE, y: down * PIECE_SIZE });
      }
  }
  return [...pieces.values()];
}

export function centreOf(points: Point[]): Point {
  const [across, down] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  return {
    x: middle(Math.min(...across), Math.max(...across)),
    y: middle(Math.min(...down), Math.max(...down)),
  };
}

export function isTooFar(from: Spot, to: Spot) {
  const squeeze = Math.cos((from.lat * Math.PI) / 180);
  const degrees = Math.hypot(to.lat - from.lat, (to.lng - from.lng) * squeeze);
  return degrees * METRES_PER_DEGREE > MOST_WALKED_METRES;
}
