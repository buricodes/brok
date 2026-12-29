import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { openNotch } from '../helpers/notch-page.mjs';

const CHROME_PORT = 9774;
const LONGEST_SHARE = 0.6;
const skip = chromePath ? false : 'Chrome is not installed';
const WATCH_DRAWING = `new Promise(resolve => {
  const { clearRect } = CanvasRenderingContext2D.prototype;
  let draws = 0;
  CanvasRenderingContext2D.prototype.clearRect = function (...given) {
    if (this.canvas.isConnected) draws++;
    return clearRect.apply(this, given);
  };
  setTimeout(() => resolve(draws), 5000);
})`;
const FRAMES_IN_THAT_TIME = 150;
let chrome;
let notch;

before(async () => {
  if (skip) return;
  chrome = await startChrome(CHROME_PORT);
  notch = await openNotch(CHROME_PORT);
});
after(() => chrome?.close());

test('the closed notch draws Brok a little larger than its place, and rests', { skip }, async t => {
  if (!(await notch.read(`!!document.querySelector('#content .face canvas')`)))
    return t.skip('This computer has no graphics card, so the flat faces are used');
  assert.equal(await notch.read(`document.querySelector('#content .face canvas').clientWidth`), 29);
  await notch.until(`document.querySelector('#content .face canvas').width === 35`);
  const draws = await notch.read(WATCH_DRAWING);
  assert.ok(draws < FRAMES_IN_THAT_TIME * LONGEST_SHARE, `drawn ${draws} times in 5 seconds`);
  assert.deepEqual(notch.errors, []);
});
