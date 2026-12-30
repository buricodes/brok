import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPart, loadFresh } from '../helpers/mac-app.mjs';

const { choose, placeOf } = loadFresh(await buildPart('main/screen/choose.ts'), {});
const display = (id, x) => ({ id, bounds: { x, y: 0, width: 1000, height: 800 } });
const [left, middle, right] = [display(1, -1000), display(2, 0), display(3, 1000)];
const window = (pid, title, x) => ({ app: title, pid, title, frame: { x, y: 100, w: 500, h: 400 } });
const around = more => ({
  displays: [middle, right, left],
  seen: {
    screens: [
      { id: 2, windows: [window(20, 'Mail', 100)] },
      { id: 1, windows: [window(10, 'Slack', -900)] },
      { id: 3, windows: [window(30, 'Sales by week', 1100), window(31, 'Film', 1200)] },
    ],
  },
  running: [
    { pid: 10, name: 'Slack' },
    { pid: 20, name: 'Mail' },
    { pid: 30, name: 'Brave Browser' },
  ],
  frontPid: 20,
  hasSelection: false,
  rested: null,
  mouse: { x: 1500, y: 700 },
  ...more,
});
const short = chosen => chosen && [chosen.display.id, chosen.window?.pid, chosen.why];
const picked = (more, wanted = {}) => short(choose(around(more), wanted));

test('what they name comes first', () => {
  const pointing = { rested: { x: 1150, y: 200 }, hasSelection: true };
  assert.deepEqual(picked(pointing, { app: 'slack' }), [1, 10, 'named']);
  assert.deepEqual(picked(pointing, { app: 'sales' }), [3, 30, 'named']);
  assert.deepEqual(picked(pointing, { place: 'left' }), [1, undefined, 'named']);
  assert.deepEqual(picked(pointing, { place: 'middle' }), [2, undefined, 'named']);
  assert.equal(picked(pointing, { app: 'Figma' }), null);
});
test('then selected text, then the mouse, then the window they use', () => {
  const rested = { x: 1150, y: 200 };
  assert.deepEqual(picked({ rested, hasSelection: true }), [2, 20, 'selected']);
  assert.deepEqual(picked({ rested }), [3, 30, 'mouse']);
  assert.deepEqual(picked({ rested: { x: 1650, y: 200 } }), [3, 31, 'mouse']);
  assert.deepEqual(picked({}), [2, 20, 'front']);
});
test('without a window it is the screen under the mouse', () => {
  assert.deepEqual(picked({ rested: { x: 1900, y: 780 } }), [3, undefined, 'mouse']);
  assert.deepEqual(picked({ seen: {}, frontPid: undefined }), [3, undefined, 'mouse']);
});
test('screens are named as they stand', () => {
  const all = [middle, right, left];
  assert.deepEqual(
    [left, middle, right].map(each => placeOf(all, each)),
    ['the left screen', 'the middle screen', 'the right screen'],
  );
  assert.equal(placeOf([middle], middle), 'the screen');
  const macBook = { ...left, internal: true };
  assert.equal(placeOf([macBook, right], macBook), "the left screen, which is the MacBook's own screen");
});
