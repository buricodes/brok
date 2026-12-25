import type { LivePlace } from '../desk/state.ts';
import type { TourStop } from './stops.ts';

const PADDING = 7;
export const TIP_WIDTH = 316;
const EDGE = 16;
const MOST_TARGETS = 6;

type Point = [x: number, y: number];
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Size {
  width: number;
  height: number;
}
export interface TipPlace {
  spot: Box | null;
  tip: Point;
  isTight?: boolean;
  arrow?: string;
  head?: string;
  loop?: string;
}

const tidy = (value: number) => value.toFixed(1);
const at = (...[x, y]: Point) => `${tidy(x)} ${tidy(y)}`;
const between = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function targetOf(stop: TourStop): Box | null {
  const boxes = [...document.querySelectorAll(stop.at)]
    .slice(0, stop.marksAll ? MOST_TARGETS : 1)
    .map(element => element.getBoundingClientRect())
    .filter(box => box.width);
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map(box => box.left));
  const y = Math.min(...boxes.map(box => box.top));
  return {
    x,
    y,
    w: Math.max(...boxes.map(box => box.right)) - x,
    h: Math.max(...boxes.map(box => box.bottom)) - y,
  };
}

function drawArrow(from: Point, bend: Point, to: Point, headLength: number) {
  const angle = Math.atan2(to[1] - bend[1], to[0] - bend[0]);
  const side = (turn: number) =>
    at(to[0] - headLength * Math.cos(angle + turn), to[1] - headLength * Math.sin(angle + turn));
  return {
    arrow: `M${at(...from)}Q${at(...bend)} ${at(...to)}`,
    head: `M${side(0.52)}L${at(...to)}L${side(-0.52)}`,
  };
}

export function placeUnderNotch(
  notch: LivePlace,
  tipHeight: number,
  size: Size,
  screen: { x: number; y: number; outerHeight: number },
): TipPlace {
  const middle = between(notch.x - screen.x, 60, size.width - 60);
  const low = between(
    notch.y - screen.y - (screen.outerHeight - size.height),
    0,
    size.height - tipHeight - 100,
  );
  const x = between(middle - TIP_WIDTH / 2, EDGE, size.width - TIP_WIDTH - EDGE);
  const y = between(low + 110, EDGE, size.height - tipHeight - EDGE);
  const from: Point = [x + TIP_WIDTH * 0.62, y - 8];
  const to: Point = [middle, low + 14];
  const bend: Point = [Math.max(from[0], to[0]) + 34, (from[1] + to[1]) / 2];
  return { spot: null, tip: [x, y], ...drawArrow(from, bend, to, 17) };
}

function spotAround(target: Box, size: Size): Box {
  const x = Math.max(3, target.x - PADDING);
  const y = Math.max(5, target.y - PADDING);
  return {
    x,
    y,
    w: Math.min(size.width - 3, target.x + target.w + PADDING) - x,
    h: Math.min(size.height - 3, target.y + target.h + PADDING) - y,
  };
}

function tipBeside(spot: Box, wanted: TourStop['side'], tipHeight: number, size: Size) {
  const gap = Math.min(96, size.width - EDGE - TIP_WIDTH - spot.x - spot.w);
  const side = wanted === 'right' && gap < 20 ? 'down' : wanted;
  const places: Record<TourStop['side'], Point> = {
    right: [spot.x + spot.w + gap, spot.y + spot.h / 2 - tipHeight / 2 + 60],
    left: [spot.x - TIP_WIDTH - 110, spot.y + spot.h + 70],
    up: [spot.x + spot.w * 0.32 - TIP_WIDTH / 2, spot.y - tipHeight - 78],
    down: [spot.x + spot.w * 0.32 - TIP_WIDTH / 2, spot.y + spot.h + 78],
  };
  const x = between(places[side][0], EDGE, size.width - TIP_WIDTH - EDGE);
  const y = between(places[side][1], EDGE, size.height - tipHeight - EDGE);
  const isTight = wanted === 'right' && side === 'down' && y < spot.y + spot.h;
  return { x: isTight ? size.width - TIP_WIDTH - EDGE : x, y, isTight };
}

function endsOfArrow(spot: Box, x: number, y: number, tipHeight: number): [from: Point, to: Point] {
  const right = spot.x + spot.w;
  const bottom = spot.y + spot.h;
  const middle = spot.y + spot.h / 2;
  if (x > right) {
    const from: Point = [x - 6, y + Math.min(tipHeight * 0.3, 70)];
    const height = spot.h < 70 ? middle : between(from[1] - 30, spot.y + 14, bottom - 14);
    return [from, [right + 9, height]];
  }
  if (x + TIP_WIDTH < spot.x)
    return [
      [x + TIP_WIDTH + 6, y + 50],
      [spot.x - 9, middle + 4],
    ];
  const isBelow = y > spot.y;
  const from: Point = [x + TIP_WIDTH * 0.42, isBelow ? y - 6 : y + tipHeight + 6];
  const inset = Math.min(40, spot.w / 2);
  const across = between(from[0] - 60, spot.x + inset, right - inset);
  return [from, [across, isBelow ? bottom + 9 : spot.y - 9]];
}

function loopAround({ x, y, w, h }: Box) {
  const curve = Math.min(18, h / 2);
  const right = x + w;
  const bottom = y + h;
  return [
    `M${at(x + curve + 12, y - 1)}L${at(right - curve, y - 3)}`,
    `Q${at(right + 2, y - 2)} ${at(right + 1, y + curve)}L${at(right, bottom - curve)}`,
    `Q${at(right, bottom + 2)} ${at(right - curve, bottom + 1)}L${at(x + curve, bottom + 2)}`,
    `Q${at(x - 2, bottom + 1)} ${at(x - 1, bottom - curve)}L${at(x, y + curve)}`,
    `Q${at(x, y + 1)} ${at(x + curve + 26, y - 6)}`,
  ].join('');
}

export function placeBeside(
  target: Box | null,
  side: TourStop['side'],
  tipHeight: number,
  size: Size,
): TipPlace {
  if (!target) return { spot: null, tip: [(size.width - TIP_WIDTH) / 2, (size.height - tipHeight) / 2] };
  const spot = spotAround(target, size);
  const { x, y, isTight } = tipBeside(spot, side, tipHeight, size);
  const [from, to] = endsOfArrow(spot, x, y, tipHeight);
  const across = to[0] - from[0];
  const down = to[1] - from[1];
  const bend: Point = [(from[0] + to[0]) / 2 - down * 0.26, (from[1] + to[1]) / 2 + across * 0.26];
  const headLength = Math.min(17, (Math.hypot(across, down) || 1) * 0.3);
  return {
    spot,
    tip: [x, y],
    isTight,
    ...drawArrow(from, bend, to, headLength),
    loop: loopAround(spot),
  };
}
