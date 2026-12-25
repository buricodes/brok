import { expect, test } from 'vitest';
import { finishedByDay, groupsOf, hintFor, summaryOf } from './sorting.ts';
import { madeUpTask, TEAM } from './testing.ts';
import { firstLineOf, timeSince } from './words.ts';

const board = (...tasks: ReturnType<typeof madeUpTask>[]) => ({ tasks, soon: [], needs: 0 });

test('tasks are grouped by what happens to them, in their own order', () => {
  const groups = groupsOf(
    board(
      madeUpTask({ id: 'later', state: 'next', order: 2 }),
      madeUpTask({ id: 'stopped', state: 'held' }),
      madeUpTask({ id: 'soon', state: 'next', order: 1 }),
      madeUpTask({ id: 'asks', state: 'need' }),
    ),
  );
  expect(groups.waiting.map(({ id }) => id)).toEqual(['soon', 'later', 'stopped']);
  expect(groups.asking.map(({ id }) => id)).toEqual(['asks']);
  expect(summaryOf(groups)).toBe('One needs you.');
});

test('an empty board says so', () => {
  expect(summaryOf(groupsOf(board()))).toBe('Nothing on right now.');
});

test('finished tasks are split by day with the newest first', () => {
  const now = Date.now();
  const days = finishedByDay(
    board(
      madeUpTask({ id: 'old', state: 'done', doneAt: now - 864e5 }),
      madeUpTask({ id: 'new', state: 'done', doneAt: now }),
    ),
  );
  expect(days.map(([day, tasks]) => [day, tasks[0]?.id])).toEqual([
    ['Today', 'new'],
    ['Yesterday', 'old'],
  ]);
});

test('the hint tells when the Bot can start', () => {
  expect(hintFor(TEAM, 'brok', board())).toBe('Brok gives it to whoever fits best.');
  expect(hintFor(TEAM, 'nova', board())).toBe('Nova is free and starts right away.');
  expect(hintFor(TEAM, 'nova', board(madeUpTask({ state: 'next' })))).toContain('busy');
  expect(hintFor(TEAM, 'moss', board())).toContain('paused');
});

test('times and first lines are short', () => {
  expect(timeSince(Date.now() - 65_000)).toBe('1:05');
  expect(timeSince(Date.now() - 3_720_000)).toBe('1 h 02 min');
  expect(firstLineOf('\n## **All** done with [this](https://a.example)\nmore')).toBe('All done with this');
});
