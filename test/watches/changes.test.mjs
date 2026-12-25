import test from 'node:test';
import path from 'node:path';
import { useRecording } from '../helpers/recording.mjs';
import * as Changes from '../../backend/src/modules/watches/changes/index.ts';

const same = useRecording(path.join(import.meta.dirname, 'changes.json'));
const TEXTS = [
  '£1,099.00',
  '1.099,00 €',
  'EUR 1.099',
  'now 1.099 only',
  '1.099.500',
  '12,5',
  '1,23,456',
  "CHF 1'200.50",
  'Rs. 500 for 3',
  '3 for £2',
  '1 299 kr',
  'none',
  '',
  'was $20 now $15',
];
const CONDITIONS = [
  { is: 'any' },
  { is: 'big' },
  { is: 'lower' },
  { is: 'higher' },
  { is: 'below', value: 100 },
  { is: 'above', value: 100 },
  { is: 'has', value: 'Sold' },
  { is: 'lacks', value: 'sold' },
  { is: 'new' },
];
const PAIRS = [
  ['£120', '£90'],
  ['£90', '£120'],
  ['£120', '£120'],
  ['£120', 'Sold out'],
  ['Sold out', '£5'],
  ['a\nb 1', 'a\nb 2'],
  ['', 'x'.repeat(130)],
];
const issues = keys => keys.map(key => ({ key, text: `Issue ${key}` }));

test('numbers and money in words', () => {
  for (const text of TEXTS) same(`“${text}”`, [Changes.numberIn(text), Changes.isMoney(text)]);
});

test('what counts as a change', () => {
  for (const cond of CONDITIONS)
    for (const [from, to] of PAIRS)
      for (const met of [false, true])
        same(
          `${JSON.stringify(cond)} ${from} to ${to.slice(0, 20)} ${met}`,
          Changes.judge({ cond, seen: { text: from, met }, noisy: ['b #'] }, { text: to }),
        );
});

test('new things on a list', () => {
  const now = { text: 'Issue 1\nIssue 2', items: issues(['1', '2']) };
  same('new', Changes.judge({ cond: { is: 'new' }, seen: { text: 'x', keys: ['1'] } }, now));
  same('nothing new', Changes.judge({ cond: { is: 'new' }, seen: { text: 'x', keys: ['2', '1'] } }, now));
  same('any, seen before', Changes.judge({ cond: { is: 'any' }, seen: { text: 'Issue 1' } }, now));
  same('any, never seen', Changes.judge({ cond: { is: 'any' }, seen: { text: '' } }, now));
});

test('parts that change all the time', () => {
  same('noise', Changes.noise('Time 10:01\nHello', 'Time 10:02\nHello\nVisitors 5'));
  same('no noise', Changes.noise('a', 'a'));
  same('starts below', Changes.starts({ is: 'below', value: 5 }, '4'));
  same('starts any', Changes.starts({ is: 'any' }, '4'));
});

test('lists inside answers', () => {
  const lists = {
    plain: '[{"id":1,"title":"One"},{"id":2,"name":"Two"}]',
    deep: { data: { issues: [{ identifier: 'A-1', title: ' Fix  it ' }], other: [1, 2] } },
    nearest: { all: [{ id: 1, deep: [{ id: 9, title: 'Deep' }] }] },
    nested: [{ id: { name: 'boxed' }, summary: 'x' }],
    empty: { data: [] },
    'mostly unnamed': [{ a: 1 }, { a: 2 }, { id: 3 }],
    words: 'hello',
    'broken words': '[1,',
    nothing: null,
    long: Array.from({ length: 501 }, (_, id) => ({ id, title: 'x'.repeat(201) })),
  };
  for (const [name, value] of Object.entries(lists)) {
    const items = Changes.itemsIn(value);
    same(name, items && [items.length, items.slice(0, 2)]);
  }
});
