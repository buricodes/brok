export interface Seat {
  id: string;
  radius: number;
  x: number;
  y: number;
}
export interface Seating {
  chosen: string;
  seats: Record<string, Seat>;
}
type Spot = Pick<Seat, 'x' | 'y'>;

export const CHOSEN_RADIUS = 84;
export const LARGEST = 38;
const SMALLEST = 9;
const GAP = 4.5;
const HALF_WIDTH = 165;
const HALF_HEIGHT = 150;
const DIRECTIONS = 60;
const LEAST_SHRINK = 0.4;
const SHRINK_STEP = 0.85;

function spotsAround(seat: Seat, radius: number): Spot[] {
  const distance = seat.radius + radius + GAP + 0.5;
  return Array.from({ length: DIRECTIONS }, (_, direction) => {
    const angle = (direction * 2 * Math.PI) / DIRECTIONS;
    return { x: seat.x + Math.cos(angle) * distance, y: seat.y + Math.sin(angle) * distance };
  });
}

interface Wish {
  spot: Spot | null;
  staysInside: boolean;
  mustMove: boolean;
}
function findSpot(radius: number, taken: Seat[], { spot: wished, staysInside, mustMove }: Wish) {
  const isInside = ({ x, y }: Spot) =>
    Math.abs(x) + radius <= HALF_WIDTH && Math.abs(y) + radius <= HALF_HEIGHT;
  const isFree = (spot: Spot) =>
    (!staysInside || isInside(spot)) &&
    !taken.some(seat => Math.hypot(seat.x - spot.x, seat.y - spot.y) < seat.radius + radius + GAP);
  if (wished && !mustMove && isFree(wished)) return wished;
  const badness = ({ x, y }: Spot) =>
    wished
      ? Math.hypot(x - wished.x, y - wished.y)
      : Math.hypot(x, y * 1.35) - (x > 0 ? 3 : 0) + (y < 0 ? 6 : 0);
  return taken
    .flatMap(seat => spotsAround(seat, radius))
    .filter(isFree)
    .reduce<Spot | null>((best, spot) => (!best || badness(spot) < badness(best) ? spot : best), null);
}

export function seatFaces(
  radii: Record<string, number>,
  chosen: string,
  last: Seating | null = null,
  shrink = 1,
): Seating {
  const wishFor = (id: string) => last?.seats[id === last.chosen ? chosen : id] ?? null;
  const wasChosen = (id: string) => id === last?.chosen;
  const others = Object.entries(radii)
    .filter(([id]) => id !== chosen)
    .sort((a, b) => Number(wasChosen(b[0])) - Number(wasChosen(a[0])) || b[1] - a[1]);
  const taken: Seat[] = [{ id: chosen, radius: CHOSEN_RADIUS, x: 0, y: 0 }];
  for (const [id, size] of others) {
    const radius = Math.max(SMALLEST * shrink, size * shrink);
    const spot = findSpot(radius, taken, {
      spot: last?.seats[last.chosen] ? wishFor(id) : null,
      staysInside: shrink > LEAST_SHRINK,
      mustMove: wasChosen(id),
    });
    if (!spot) return seatFaces(radii, chosen, last, shrink * SHRINK_STEP);
    taken.push({ id, radius, x: spot.x, y: spot.y });
  }
  return { chosen, seats: Object.fromEntries(taken.map(seat => [seat.id, seat])) };
}
