export interface Point {
  x: number;
  y: number;
}
export interface Flight {
  from: Point;
  to: Point;
  startedAt: number;
  ms: number;
}
export interface Inked extends Point {
  at: number;
}

const BEND_SHARE = 0.22;
const MOST_BEND = 70;
const MOST_TILT = 18;
const TILT_PER = 13;
const WANDER = { x: 22, y: 10, perSecond: 5.2 };

export const TRAIL_MS = 620;
const STROKES = [TRAIL_MS, 360, 160];
const SPLASH_RAYS = 7;

const easeInOut = (share: number) => (share < 0.5 ? 8 * share ** 4 : 1 - (-2 * share + 2) ** 4 / 2);
const easeOut = (share: number) => 1 - (1 - share) ** 4;

export function shareOf({ startedAt, ms }: Flight, now: number) {
  return ms <= 0 ? 1 : Math.min(1, Math.max(0, (now - startedAt) / ms));
}

export function alongFlight(flight: Flight, now: number) {
  const { from, to } = flight;
  const share = shareOf(flight, now);
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const far = Math.hypot(dx, dy) || 1;
  const middle = Math.sin(easeInOut(share) * Math.PI);
  const bend = middle * Math.min(MOST_BEND, far * BEND_SHARE);
  return {
    x: from.x + dx * easeInOut(share) + (dy / far) * bend,
    y: from.y + dy * easeInOut(share) - (dx / far) * bend,
    tilt: middle * Math.max(-MOST_TILT, Math.min(MOST_TILT, dx / TILT_PER)),
  };
}

export function wanderAt(ms: number, width: number): Point {
  const turn = (ms / 1000) * WANDER.perSecond;
  return { x: Math.sin(turn) * WANDER.x * width, y: Math.sin(turn * 2) * WANDER.y * width };
}

const written = ({ x, y }: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const between = (one: Point, other: Point) => ({ x: (one.x + other.x) / 2, y: (one.y + other.y) / 2 });

function pathThrough([first, ...rest]: Point[]) {
  const last = rest.at(-1);
  if (!first || !last) return '';
  const curves = rest.slice(0, -1).map((point, place) => {
    const next = rest[place + 1] ?? last;
    return `Q${written(point)} ${written(between(point, next))}`;
  });
  return `M${written(first)}${curves.join('')}L${written(last)}`;
}

export const trailPaths = (trail: Inked[], now: number) =>
  STROKES.map(ms => pathThrough(trail.filter(({ at }) => now - at <= ms)));

export function splashPath({ x, y }: Point, share: number) {
  const near = 12 + easeOut(share) * 16;
  return Array.from({ length: SPLASH_RAYS }, (_none, ray) => {
    const turn = (ray / SPLASH_RAYS) * Math.PI * 2 + 0.3;
    const far = near + (ray % 2 ? 9 : 5) * (1 - share);
    const [across, down] = [Math.cos(turn), Math.sin(turn)];
    return `M${(x + across * near).toFixed(1)} ${(y + down * near).toFixed(1)}L${(x + across * far).toFixed(1)} ${(y + down * far).toFixed(1)}`;
  }).join('');
}
