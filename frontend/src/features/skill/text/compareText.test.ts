import { expect, test } from 'vitest';
import { align } from './align.ts';
import { changedWords } from './changedWords.ts';
import { compareText } from './compareText.ts';
import { linePieces } from './linePieces.ts';
import { shapeLines } from './shapeLines.ts';
import { readableLines, visibleParts } from './visibleLines.ts';

const shaped = (before: string, after: string) => shapeLines(compareText(before, after));
const pieces = (before: string, after: string, showsGone = true) =>
  shaped(before, after).map(line => linePieces(line, showsGone).map(({ look, text }) => `${look}:${text}`));

test('texts are lined up by what they share', () => {
  expect(align(['a', 'b', 'c'], ['a', 'x', 'c'])).toEqual([
    ['=', 'a'],
    ['-', 'b'],
    ['+', 'x'],
    ['=', 'c'],
  ]);
  expect(align([], [])).toEqual([]);
});

test('a changed line shows only the words that changed', () => {
  expect(pieces('Post once a day', 'Post twice a day')).toEqual([
    ['plain:Post ', 'gone:once', 'plain: ', 'new:twice', 'plain: a day'],
  ]);
  expect(pieces('Post once a day', 'Post twice a day', false)).toEqual([
    ['plain:Post ', 'new:twice', 'plain: a day'],
  ]);
});

test('one shared word between two changes joins them', () => {
  const changes = changedWords('we eat old bread here', 'we eat new cake here').filter(run => !run.isSame);
  expect(changes).toEqual([{ isSame: false, gone: 'old bread', added: 'new cake' }]);
});

test('a line with nothing in common is new, not edited', () => {
  const lines = compareText('same\nfirst thing', 'same\nother words here\nsecond');
  expect(lines.map(({ change }) => change)).toEqual(['same', 'added', 'added', 'gone']);
});

test('headings, points and code keep their shape', () => {
  const text = '## Title\n  - point\n2) next\n```\n# not a title\n```';
  const lines = shaped(text, text);
  expect(
    lines.map(({ heading, mark, depth, isCode, isFence }) => [heading, mark, depth, isCode, isFence]),
  ).toEqual([
    [2, '', 0, false, false],
    [0, '•', 1, false, false],
    [0, '2.', 0, false, false],
    [0, '', 0, false, true],
    [0, '', 0, true, false],
    [0, '', 0, false, true],
  ]);
});

test('a long part that stayed the same is folded until it is opened', () => {
  const same = Array.from({ length: 12 }, (_, line) => `line ${line}`).join('\n');
  const lines = readableLines(shaped(`${same}\nold end`, `${same}\nnew end`), true);
  const folded = visibleParts(lines, []);
  expect(folded[0]).toEqual({ hiddenFrom: 0, hiddenLines: 10 });
  expect(folded).toHaveLength(4);
  expect(visibleParts(lines, [0])).toHaveLength(13);
});
