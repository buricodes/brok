import { expect, test } from 'vitest';
import { readCode } from './readCode.ts';

const looksOf = (info: string, source: string) =>
  readCode(info, source).lines.flatMap(line => line.filter(([look]) => look));

test.each([
  ['js', 'JavaScript', ''],
  ['js title="src/a b.js"', 'src/a b.js', 'src/a b.js'],
  ['src/plan.py', 'src/plan.py', 'src/plan.py'],
  ['ts:src/a.ts', 'src/a.ts', 'src/a.ts'],
  ['css', 'CSS', ''],
  ['text', 'Text', ''],
  ['', 'Text', ''],
  ['constructor', 'Constructor', ''],
  ['cobol', 'Cobol', ''],
])('a box marked "%s" is called %s', (info, label, file) => {
  expect(readCode(info, 'x')).toMatchObject({ label, file });
});

test('only a box without any mark is plain words', () => {
  expect(readCode('', 'x').isPlain).toBe(true);
  expect(readCode('js', 'x').isPlain).toBe(false);
});

test('words of the language, strings, numbers and calls get their own look', () => {
  expect(looksOf('js', "const a = go('b', 1); // note")).toEqual([
    ['keyword', 'const'],
    ['function', 'go'],
    ['string', "'b'"],
    ['number', '1'],
    ['comment', '// note'],
  ]);
  expect(looksOf('json', '{"a": "b"}')).toEqual([
    ['property', '"a"'],
    ['string', '"b"'],
  ]);
  expect(looksOf('sql', 'SELECT x')).toEqual([['keyword', 'SELECT']]);
  expect(looksOf('diff', '+a\n-b\n@@ c\nd').map(([look]) => look)).toEqual(['added', 'removed', 'comment']);
});

test('words in quotes over several lines keep their look on each of them', () => {
  expect(readCode('js', '`a\nb`;').lines).toEqual([
    [['string', '`a']],
    [
      ['string', 'b`'],
      ['', ';'],
    ],
  ]);
});

test('no letter is lost, whatever the code is', () => {
  const source = 'const `a ${b}\n\n<x y="1">\n  "open\n# ünï 😀';
  for (const info of ['js', 'py', 'html', 'css', 'yaml', 'sh', 'cobol'])
    expect(
      readCode(info, source)
        .lines.map(line => line.map(([, text]) => text).join(''))
        .join('\n'),
    ).toBe(source);
});

test('very long code shows its first lines and keeps all of its text', () => {
  const source = 'x\n'.repeat(5000);
  const { lines, hiddenLines, text } = readCode('', source);
  expect([lines.length, hiddenLines, text.length]).toEqual([4000, 1000, source.length - 1]);
});
