import { expect, test } from 'vitest';
import { archiveRows } from './archiveRows.ts';
import { nextOrder, sorted } from './sorting.ts';

const inOrder = (cells: string[], isUp = true) =>
  sorted(
    cells.map(cell => [cell]),
    { column: 0, isUp },
  ).flat();

test.each([
  [
    ['18,920.00', '45', '−219.00', '1,284.50'],
    ['−219.00', '45', '1,284.50', '18,920.00'],
  ],
  [
    ['1.284,50', '3,20', '12,00'],
    ['3,20', '12,00', '1.284,50'],
  ],
  [
    ["1'200.00", '£90', 'x'],
    ['£90', "1'200.00", 'x'],
  ],
  [
    ['02.12.2025', '30.01.2024', '01.12.2025'],
    ['30.01.2024', '01.12.2025', '02.12.2025'],
  ],
  [
    ['11 Dec', '2 Dec', '30 Nov'],
    ['30 Nov', '2 Dec', '11 Dec'],
  ],
  [
    ['item 10', 'Item 2', 'äpfel'],
    ['äpfel', 'Item 2', 'item 10'],
  ],
])('%j sorts as a person would', (cells, wanted) => expect(inOrder(cells)).toEqual(wanted));

test('empty cells stay last both ways', () => {
  expect(inOrder(['', '2', '1'])).toEqual(['1', '2', '']);
  expect(inOrder(['', '2', '1'], false)).toEqual(['2', '1', '']);
});

test('the third press brings the order of the file back', () => {
  const first = nextOrder(null, 1);
  const second = nextOrder(first, 1);
  expect([first?.isUp, second?.isUp, nextOrder(second, 1)]).toEqual([true, false, null]);
  expect(nextOrder(second, 2)).toEqual({ column: 2, isUp: true });
});

test('a zip is drawn as folders with what is in them', () => {
  const rows = archiveRows([
    { id: 0, path: 'Read me.txt', size: 1 },
    { id: 1, path: 'Post/May/b.pdf', size: 20 },
    { id: 2, path: 'Post/a.pdf', size: 10 },
  ]);
  expect(rows.map(({ name, depth, ids }) => [name, depth, ids])).toEqual([
    ['Post', 0, [1, 2]],
    ['May', 1, [1]],
    ['b.pdf', 2, [1]],
    ['a.pdf', 1, [2]],
    ['Read me.txt', 0, [0]],
  ]);
  expect(rows[0]?.size).toBe(30);
});
