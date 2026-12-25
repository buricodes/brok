import { expect, test } from 'vitest';
import {
  addLine,
  addPin,
  keepSheet,
  openSheet,
  whatIsMissing,
  withNote,
  withoutLast,
  type Sheet,
} from './sheet.ts';

const EMPTY: Sheet = { marks: [], all: '' };

test('a second line joins the last mark until it has words', () => {
  const one = addLine(
    EMPTY,
    [
      [0.5, 0.8],
      [0.4, 0.2],
    ],
    1,
  );
  expect(one.marks[0]).toMatchObject({ x: 0.4, y: 0.2 });
  const two = addLine(one, [[0.1, 0.1]], 2);
  expect(two.marks).toHaveLength(1);
  expect(two.marks[0]?.lines).toHaveLength(2);
  const three = addLine(withNote(two, 1, 'red'), [[0.1, 0.1]], 3);
  expect(three.marks.map(({ id }) => id)).toEqual([1, 3]);
  expect(withoutLast(two).marks[0]?.lines).toHaveLength(1);
  expect(withoutLast(three).marks).toHaveLength(1);
});

test('every mark needs words', () => {
  const sheet = addPin(withNote(addPin(EMPTY, [0, 0], 1), 1, 'a'), [1, 1], 2);
  expect(whatIsMissing(sheet)).toEqual({ note: 2, fault: 'Say what should change at mark 2.' });
  expect(whatIsMissing(withNote(sheet, 2, 'b'))).toBeNull();
});

test('marks are kept for the last eight pictures', () => {
  const sheet = addPin(EMPTY, [0, 0], 1);
  openSheet('first');
  keepSheet('first', sheet);
  for (let count = 0; count < 7; count++) openSheet(`p${count}`);
  expect(openSheet('first')).toBe(sheet);
  for (let count = 0; count < 8; count++) openSheet(`q${count}`);
  expect(openSheet('first').marks).toHaveLength(0);
});
