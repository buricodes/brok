import test from 'node:test';
import assert from 'node:assert/strict';
import { classesIn, hugeScales, namesUsedTwice } from '../../tools/window/styles.mjs';

test('finds the classes Tailwind made', () => {
  const css =
    '@layer theme{:root{--a:1}}@layer utilities{.size-18{width:18px}.hover\\:grid:hover{display:grid}}';
  assert.deepEqual(classesIn(css), ['size-18', 'hover:grid']);
  assert.deepEqual(classesIn('.old{color:red}'), []);
});

test('finds a name that is a colour and a text size at once', () => {
  const theme = '--color-note: red; --color-dim: grey; --text-note: 12px; --text-note--line-height: 18px;';
  assert.deepEqual(namesUsedTwice(theme), ['note']);
});

test('finds a size that was meant to be a part of a percent', () => {
  const names = ['active:scale-985', 'active:scale-98', 'scale-x-985!', 'scale-[0.985]', 'grayscale-985'];
  assert.deepEqual(hugeScales(names), ['active:scale-985', 'scale-x-985!']);
});
