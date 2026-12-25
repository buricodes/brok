import { expect, test } from 'vitest';
import { columnSides } from './columnSides.ts';
import { tableAs, tableAsMarkup, withoutFormula } from './tableForms.ts';

const TABLE = {
  rows: [
    ['Name', 'Cost'],
    ['Tea | milk', '3'],
    ['日本', '-12'],
  ],
  isNumber: [false, true],
};

test('columns stand where the table says, and numbers stand right', () => {
  const rows = [
    ['a', 'b', 'c', '£3.50', 'x', '**12**'],
    ['a', 'b', 'c', '−4%', '1', '–'],
  ];
  expect(columnSides(6, [':-', '-:', ':-:', '-', '-', '-'], rows)).toEqual([
    'start',
    'end',
    'middle',
    'end',
    'start',
    'end',
  ]);
  expect(columnSides(1, [], [])).toEqual(['start']);
});

test.each([
  ['=1+1', "'=1+1"],
  ['+cmd', "'+cmd"],
  ['@SUM(A1)', "'@SUM(A1)"],
  ['-x', "'-x"],
  ['\tx', "'\tx"],
  ['-12', '-12'],
  ['+4%', '+4%'],
  ['words', 'words'],
])('%s goes into a spreadsheet as %s', (cell, safe) => {
  expect(withoutFormula(cell)).toBe(safe);
});

test('a table for a message lines up, also with wide letters', () => {
  expect(tableAs('message', TABLE)).toBe(
    '```\nName        Cost\n----------  ----\nTea | milk     3\n日本         -12\n```',
  );
  expect(tableAs('message', { rows: [['```']], isNumber: [false] })).not.toMatch(/```\n```/);
});

test('a table for a spreadsheet and as Markdown', () => {
  expect(tableAs('sheet', { rows: [['=a', 'b\tc']], isNumber: [false, false] })).toBe("'=a\tb c");
  expect(tableAs('markdown', TABLE)).toBe(
    '| Name | Cost |\n| --- | ---: |\n| Tea \\| milk | 3 |\n| 日本 | -12 |',
  );
});

test('words in a table never become code in a spreadsheet', () => {
  expect(tableAsMarkup({ rows: [['<img src=x onerror="a">']], isNumber: [false] })).toBe(
    '<table><tr><td>&lt;img src=x onerror=&quot;a&quot;&gt;</td></tr></table>',
  );
});
