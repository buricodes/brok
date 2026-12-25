import { expect, test } from 'vitest';
import { cardAsMarkdown, sortedRows, tableAsCsv, withUnit } from './tables.ts';

const TABLE = {
  columns: ['Name', 'Price'],
  rows: [
    ['Bread', '£20'],
    ['Ale', '£3'],
    ['Cake', '−£100'],
  ],
};

test('prices sort as numbers, in both directions', () => {
  const names = (direction: 1 | -1) => sortedRows(TABLE, { column: 1, direction }).map(([name]) => name);
  expect(names(1)).toEqual(['Cake', 'Ale', 'Bread']);
  expect(names(-1)).toEqual(['Bread', 'Ale', 'Cake']);
});

test('a cell that looks like a formula cannot run in a spreadsheet', () => {
  const table = {
    columns: ['a', 'b'],
    rows: [
      ['=1+1', '-5'],
      ['@x', 'say "hi", you'],
    ],
  };
  expect(tableAsCsv(table)).toBe(`a,b\n'=1+1,-5\n'@x,"say ""hi"", you"\n`);
});

test('a card copies as Markdown', () => {
  const items = [{ text: 'One', done: true }, { text: 'Two', done: false }, { text: 'Three' }];
  expect(cardAsMarkdown({ title: 'Today', takeaway: 'Start early', items })).toBe(
    '# Today\n\n**Start early**\n\n- [x] One\n- [ ] Two\n- Three\n',
  );
});

test('money below nothing keeps its sign in front', () => {
  expect(withUnit(-1200, '£')).toBe('−£1,200');
  expect(withUnit(3, 'h')).toBe('3 h');
});
