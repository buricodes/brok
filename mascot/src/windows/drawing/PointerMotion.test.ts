import { expect, test } from 'vitest';
import { PointerMotion } from './PointerMotion.ts';

const lively = () => new PointerMotion(() => false);
function drawn(motion: PointerMotion, now: number) {
  const frame = motion.draw(now);
  if (!frame) throw new Error('Nothing was drawn.');
  return frame;
}

test('it flies in a curve and lands exactly on the spot', () => {
  const motion = lively();
  motion.go({ x: 0, y: 0, mood: 'move' }, 0);
  motion.go({ x: 400, y: 0, mood: 'press', glide: 200 }, 0);
  const halfway = drawn(motion, 100);
  expect(halfway.x).toBeCloseTo(200);
  expect(Math.abs(halfway.y)).toBeGreaterThan(20);
  const landed = drawn(motion, 200);
  expect([landed.x, landed.y]).toEqual([400, expect.closeTo(0)]);
});
test('a press splashes on landing and then rests', () => {
  const motion = lively();
  motion.go({ x: 0, y: 0, mood: 'move' }, 0);
  motion.go({ x: 400, y: 0, mood: 'press', glide: 200 }, 0);
  expect(drawn(motion, 100).splash).toBe('');
  expect(drawn(motion, 300).splash).not.toBe('');
  motion.draw(1500);
  expect(motion.isMoving(1500)).toBe(false);
});
test('a new mood on the same spot does not cut the flight short', () => {
  const motion = lively();
  motion.go({ x: 0, y: 0, mood: 'move' }, 0);
  motion.go({ x: 400, y: 0, mood: 'press', glide: 200 }, 0);
  motion.go({ x: 400, y: 0, mood: 'think' }, 100);
  expect(drawn(motion, 100).x).toBeCloseTo(200);
});
test('it stays alive while thinking, and lies still while it waits for a yes', () => {
  const motion = lively();
  motion.go({ x: 100, y: 100, mood: 'think' }, 0);
  for (let now = 0; now < 2000; now += 50) motion.draw(now);
  expect(motion.isMoving(2000)).toBe(true);
  motion.go({ x: 100, y: 100, mood: 'ask' }, 2000);
  for (let now = 2000; now < 4000; now += 50) motion.draw(now);
  expect(motion.isMoving(4000)).toBe(false);
});
test('it comes in from the other screen', () => {
  const motion = lively();
  motion.go({ x: 50, y: 50, mood: 'move', glide: 200, from: { x: -500, y: 50 } }, 0);
  expect(drawn(motion, 0).x).toBe(-500);
});
test('with reduced motion it jumps, without ink or wandering', () => {
  const motion = new PointerMotion(() => true);
  motion.go({ x: 0, y: 0, mood: 'move' }, 0);
  motion.go({ x: 400, y: 0, mood: 'think', glide: 200 }, 0);
  const jumped = drawn(motion, 1);
  expect([jumped.x, jumped.trail.join('')]).toEqual([400, '']);
  expect(motion.isMoving(1)).toBe(false);
});
