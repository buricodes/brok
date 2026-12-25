import { expect, test } from 'vitest';
import { curveOf, DAY, forecastOf, startedWeek, usedAt, WEEK } from './weekCurve.ts';
import { CHOSEN_RADIUS, seatFaces } from './seating.ts';
import { busiestDay, scaleOf, summarise } from './workSummary.ts';

const START = Date.UTC(2026, 11, 21);
const HALF_DAY = DAY / 2;
const weekWith = (percent: number, bots = {}) => ({
  start: START,
  stepMs: HALF_DAY,
  resetAt: START + WEEK,
  percent,
  bots,
});

test('the curve ends at the figure Claude gives and drops by the work moved away', () => {
  const week = weekWith(40, { nova: [3, 0], sage: [0, 1] });
  expect(curveOf(week, {}, START + DAY).used).toBeCloseTo(40);
  expect(curveOf(week, { nova: 1 }, START + DAY).used).toBeCloseTo(10);
  expect(usedAt(curveOf(week, {}, START + DAY), 0.25 / 7)).toBeCloseTo(15);
});

test('a week without known work is a straight line', () => {
  const curve = curveOf(weekWith(20), {}, START + DAY);
  expect(curve.points.map(point => Math.round(point.used))).toEqual([0, 10, 20]);
});

test('says when the plan runs out, has room, or is already empty', () => {
  const words = (percent: number) => {
    const week = weekWith(percent, { nova: [1] });
    return forecastOf(week, curveOf(week, {}, START + WEEK / 2)).words;
  };
  expect(words(30)).toBe('The week would end at 60%, with room to spare.');
  expect(words(80)).toMatch(/^At this pace it runs out .*, about 63 hours before the week starts again\.$/);
  expect(words(100)).toMatch(/^Your Bots are back/);
});

test('a plan that has no week yet has no curve', () => {
  expect(startedWeek({ weekly: { percent: 3, resetAt: 0 }, session: null, bots: {} })).toBeNull();
});

test('faces never touch, also with very many Bots, and the chosen one sits in the middle', () => {
  const radii = Object.fromEntries(Array.from({ length: 80 }, (_, index) => [`bot${index}`, 38 - index / 3]));
  const first = seatFaces(radii, 'bot0');
  const second = seatFaces(radii, 'bot7', first);
  for (const { chosen, seats } of [first, second]) {
    expect(seats[chosen]).toEqual({ id: chosen, radius: CHOSEN_RADIUS, x: 0, y: 0 });
    const all = Object.values(seats);
    expect(all).toHaveLength(80);
    for (const [index, a] of all.entries())
      for (const b of all.slice(index + 1))
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.radius + b.radius);
  }
});

test('adds up the work of all days', () => {
  const day = (at: number, bots: Record<string, number>) => ({ day: at, bots, sources: { user: 1 } });
  const days = [day(1, { nova: 1 }), day(2, { nova: 2, sage: 4 }), day(3, {})];
  const { all, ranking, sources } = summarise(days);
  expect(all).toBe(7);
  expect(ranking).toEqual([
    { id: 'sage', amount: 4 },
    { id: 'nova', amount: 3 },
  ]);
  expect(sources).toEqual({ user: 3 });
  expect(busiestDay(days, 'nova')).toMatchObject({ worked: 2, best: { day: 2 } });
  expect(scaleOf(days)).toEqual({ top: 10, lines: [5, 10] });
});
