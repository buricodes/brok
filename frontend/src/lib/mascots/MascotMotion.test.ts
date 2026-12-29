import { beforeEach, expect, test, vi } from 'vitest';
import { MascotMotion, type MascotSeen } from './MascotMotion.ts';

const FRAME = 1 / 30;
const SEEN: MascotSeen = { mood: 'idle', smiles: false, isLarge: false, voice: 0, lid: 1, gaze: null };

const seenAs = (change: Partial<MascotSeen>) => ({ ...SEEN, ...change });

function play(motion: MascotMotion, seconds: number, seen: MascotSeen) {
  let moving = 0;
  let pose = motion.step(0, seen);
  for (let time = 0; time < seconds; time += FRAME) {
    pose = motion.step(FRAME, seen);
    if (motion.isMoving) moving++;
  }
  return { pose, share: moving / (seconds / FRAME) };
}

beforeEach(() => {
  let seed = 1;
  vi.spyOn(Math, 'random').mockImplementation(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
});

test('a mascot with nothing to do is still most of the time', () => {
  expect(play(new MascotMotion(1), 60, SEEN).share).toBeLessThan(0.5);
});

test('a sleeping mascot stops moving and keeps its eyes shut', () => {
  const motion = new MascotMotion(1);
  play(motion, 3, seenAs({ mood: 'asleep' }));
  const { pose, share } = play(motion, 20, seenAs({ mood: 'asleep' }));
  expect(share).toBe(0);
  expect(pose.arc).toBeCloseTo(-1, 1);
});

test('one that needs you jumps for a while, then waits with a hand up', () => {
  const motion = new MascotMotion(1);
  expect(play(motion, 6, seenAs({ mood: 'needs' })).share).toBeGreaterThan(0.99);
  play(motion, 4, seenAs({ mood: 'needs' }));
  const { pose, share } = play(motion, 20, seenAs({ mood: 'needs' }));
  expect(share).toBeLessThan(0.2);
  expect(pose.armR).toBeGreaterThan(1);
});

test('the mouth follows the voice', () => {
  const quiet = play(new MascotMotion(1), 1, seenAs({ mood: 'talking' })).pose.talk;
  const loud = play(new MascotMotion(1), 1, seenAs({ mood: 'talking', voice: 1 })).pose.talk;
  expect(loud).toBeGreaterThan(quiet + 0.5);
});
