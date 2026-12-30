import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { TurnEnd } from './TurnEnd.ts';

const QUIET = 0;
const LOUD = 0.2;
const DONE = { certain: 'What is on my list?', isOpen: false };
const HALF = { certain: 'I went to', isOpen: false };
const talking = { isHeld: false, isFollowUp: false, isLive: true, canEndQuickly: true };

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());
const pass = (ms: number) => vi.advanceTimersByTime(ms);

test('a finished sentence ends the turn sooner than half a one', () => {
  const turn = new TurnEnd(talking);
  turn.judge(LOUD, HALF);
  pass(1000);
  expect(turn.judge(QUIET, HALF)).toBeNull();
  expect(turn.judge(QUIET, { ...DONE, isOpen: true })).toBeNull();
  expect(turn.judge(QUIET, DONE)).toBe('said');
  pass(1100);
  expect(turn.judge(QUIET, HALF)).toBe('said');
});

test('holding the key never ends by itself', () => {
  const turn = new TurnEnd({ ...talking, isHeld: true });
  turn.judge(LOUD, DONE);
  pass(150_000);
  expect(turn.judge(QUIET, DONE)).toBeNull();
});

test('silence after a reply ends the talk, silence at the start is a turn', () => {
  const [followUp, first] = [new TurnEnd({ ...talking, isFollowUp: true }), new TurnEnd(talking)];
  pass(7500);
  expect(followUp.judge(QUIET, HALF)).toBe('silent');
  expect(first.judge(QUIET, HALF)).toBeNull();
  pass(1000);
  expect(first.judge(QUIET, HALF)).toBe('said');
});

test('it listens on for as long as more is still coming', () => {
  let isComing = true;
  const turn = new TurnEnd({ ...talking, isFollowUp: true, isPatient: () => isComing });
  pass(20_000);
  expect(turn.judge(QUIET, HALF)).toBeNull();
  isComing = false;
  expect(turn.judge(QUIET, HALF)).toBe('silent');
});

test('a short command ends the turn soonest, but only when nothing else was said', () => {
  const turn = new TurnEnd(talking);
  turn.judge(LOUD, HALF);
  pass(400);
  expect(turn.judge(QUIET, { certain: 'Scroll down', isOpen: true })).toBeNull();
  pass(150);
  expect(turn.judge(QUIET, { certain: 'Scroll down until you see the price', isOpen: true })).toBeNull();
  expect(turn.judge(QUIET, { certain: 'Scroll down', isOpen: true })).toBe('said');
  const dictating = new TurnEnd({ ...talking, canEndQuickly: false });
  dictating.judge(LOUD, HALF);
  pass(1000);
  expect(dictating.judge(QUIET, { certain: 'down', isOpen: false })).toBeNull();
});
