import { expect, test } from 'vitest';
import { piecesFor, pointOf, zoomFor } from '@shared/mapMath.ts';

const LISBON = { lat: 38.7099, lng: -9.1431 };
const PORTO = { lat: 41.1496, lng: -8.6109 };
const ROOM = { width: 420, height: 150 };

test('the middle of the world is the middle of the map', () => {
  const { x, y } = pointOf({ lat: 0, lng: 0 }, 0);
  expect(x).toBeCloseTo(128);
  expect(y).toBeCloseTo(128);
});

test('zooms out until everything fits, and never closer than a few streets', () => {
  expect(zoomFor([LISBON], ROOM)).toBe(16);
  const far = zoomFor([LISBON, PORTO], ROOM);
  expect(far).toBeLessThan(8);
  const [one, other] = [pointOf(LISBON, far), pointOf(PORTO, far)];
  expect(Math.abs(one.y - other.y)).toBeLessThanOrEqual(ROOM.height);
});

test('pieces cover the view once, also at the edge of the world', () => {
  const centre = pointOf(LISBON, 15);
  const pieces = piecesFor([centre, centre], 15, { width: 760, height: 276 });
  expect(new Set(pieces.map(({ key }) => key)).size).toBe(pieces.length);
  expect(pieces.length).toBeLessThanOrEqual(12);
  const edge = piecesFor([pointOf({ lat: 84, lng: 179.99 }, 2)], 2, { width: 760, height: 276 });
  for (const { name } of edge) expect(name).toMatch(/^2\/[0-3]\/[0-3]$/);
});
