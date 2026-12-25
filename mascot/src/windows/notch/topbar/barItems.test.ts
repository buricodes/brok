import { expect, test } from 'vitest';
import { roomFor, signalWords, timeLeft } from './barItems.ts';
import type { BarNews } from './types.ts';

const middle = innerWidth / 2;
const bar: BarNews = { shown: false, mac: true, items: [], x: 0, y: 0, height: 32, sound: null, music: null };

test('the closed notch keeps its size when nothing is in the way', () => {
  expect(roomFor(344, bar)).toBeNull();
  expect(roomFor(344, { ...bar, items: [{ x: middle + 400, w: 30 }] })).toBeNull();
});

test('it stops before the first icon and the last menu', () => {
  const items = [{ x: middle + 140, w: 30 }];
  expect(roomFor(344, { ...bar, items })).toEqual({ width: 307, shift: -18.5, left: 0, right: 1 });
  const menus = [{ x: middle - 200, w: 100 }];
  expect(roomFor(344, { ...bar, items, menus })?.left).toBe(2);
});

test('the bar speaks in words', () => {
  expect(signalWords('Wi‑Fi, connected, 3 bars')).toBe('Strong signal');
  expect(timeLeft({ state: 'playing', at: 50, read: 0, length: 200 }, 10_000)).toBe('-2:20');
});
