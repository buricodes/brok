import { expect, test } from 'vitest';
import { drawFace, drawShape } from './index.ts';

const ATTACK = '"><img src=x onerror=alert(1)>';
const CODE = /<img|onerror/;

test.each([
  [ATTACK, 'red'],
  ['pebble', ATTACK],
  ['constructor', '__proto__'],
])('a Bot with the look %s and %s cannot put code into its face', (shape, color) => {
  expect(drawFace({ id: ATTACK, shape, color }, 'main')).not.toMatch(CODE);
});

test('a shape is only ever filled with a plain colour', () => {
  expect(drawShape('pebble', ATTACK)).not.toMatch(CODE);
  expect(drawShape(ATTACK, '#fff')).not.toMatch(CODE);
  expect(drawShape('pebble', '#ff2f92')).toContain('fill="#ff2f92"');
});
