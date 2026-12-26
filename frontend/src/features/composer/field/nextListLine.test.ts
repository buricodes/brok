import { expect, test } from 'vitest';
import { nextListLine } from './nextListLine.ts';

test.each([
  ['- milk', '\n- '],
  ['Buy:\n* milk', '\n* '],
  ['9. nine', '\n10. '],
  ['  2) two', '\n  3) '],
  ['> she said', '\n> '],
])('carries on after %j', (before, added) => {
  expect(nextListLine(before)).toEqual({ removed: 0, added });
});

test('an empty line ends the list', () => {
  expect(nextListLine('- milk\n- ')).toEqual({ removed: 2, added: '' });
});

test.each(['hello', '-milk', '3.5 percent', '- milk\nthen', '2026. was a year', ''])(
  'leaves %j alone',
  before => {
    expect(nextListLine(before)).toBeNull();
  },
);
