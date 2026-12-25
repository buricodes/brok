import { expect, test } from 'vitest';
import { placeBeside, placeUnderNotch, TIP_WIDTH } from './geometry.ts';

const SIZE = { width: 1280, height: 840 };
const HEIGHT = 200;
const inside = ([x, y]: [number, number], { width, height } = SIZE) =>
  x >= 16 && y >= 16 && x + TIP_WIDTH <= width - 16 && y + HEIGHT <= height - 16;

test('without a target the tip sits in the middle and draws no arrow', () => {
  const place = placeBeside(null, 'right', HEIGHT, SIZE);
  expect(place).toEqual({ spot: null, tip: [482, 320] });
});

test('the tip stays inside the window on every side', () => {
  const corners = [
    { x: 0, y: 0, w: 240, h: 40 },
    { x: 1200, y: 10, w: 36, h: 36 },
    { x: 260, y: 780, w: 900, h: 50 },
  ];
  for (const target of corners)
    for (const side of ['up', 'down', 'left', 'right'] as const)
      expect(inside(placeBeside(target, side, HEIGHT, SIZE).tip)).toBe(true);
});

test('with no room beside a tall target the arrow is left out', () => {
  const small = { width: 760, height: 620 };
  const place = placeBeside({ x: 240, y: 60, w: 500, h: 500 }, 'right', HEIGHT, small);
  expect(place.isTight).toBe(true);
  expect(inside(place.tip, small)).toBe(true);
});

test('under the open notch the arrow ends just below it', () => {
  const place = placeUnderNotch({ x: 640, y: 160 }, HEIGHT, SIZE, { x: 0, y: 0, outerHeight: 840 });
  expect(place.tip).toEqual([482, 270]);
  expect(place.arrow).toMatch(/ 640\.0 174\.0$/);
  expect(place.spot).toBeNull();
});
