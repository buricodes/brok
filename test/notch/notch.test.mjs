import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrok } from '../helpers/brok.mjs';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { openTab } from '../helpers/tab.mjs';

const CHROME_PORT = 9882;
const PAGE = new URL('../../mascot/index.html', import.meta.url).href;
const REAL_BROK = 'http://127.0.0.1:8799';
const skip = chromePath ? false : 'Chrome is not installed';
const STAND_IN_MAC = `
  window.heard = {};
  window.mascot = new Proxy({}, {
    get: (_, name) => (...given) => {
      if (/^on[A-Z]/.test(name)) window.heard[name] = given[0];
      return Promise.resolve(null);
    },
  });
`;
let brok;
let chrome;
let tab;

before(async () => {
  if (skip) return;
  [brok, chrome] = await Promise.all([startBrok(9880), startChrome(CHROME_PORT)]);
  tab = await openTab(CHROME_PORT, { before: STAND_IN_MAC, redirect: { from: REAL_BROK, to: brok.url } });
  await tab.open(PAGE);
  await tab.until(
    `typeof D === 'object' && window.BrokFaces && document.getElementById('content').innerHTML.length > 50`,
  );
});
after(async () => {
  await chrome?.close();
  await brok?.stop();
});

test('the closed notch loads without errors', { skip }, async () => {
  assert.equal(await tab.read(`viewName()`), 'closed');
  assert.deepEqual(tab.errors, []);
});

test('it opens when the mouse is over it', { skip }, async () => {
  await tab.read(`hovering = true; render()`);
  assert.equal(await tab.read(`viewName()`), 'open');
  await tab.read(`hovering = false; render()`);
  assert.equal(await tab.read(`viewName()`), 'closed');
  assert.deepEqual(tab.errors, []);
});

test('something that waits for the user is shown first', { skip }, async () => {
  const item = `{ requestId: 'r1', kind: 'approval', botId: 'nova', bot: 'Nova', name: 'Nova', summary: 'npm test' }`;
  const html = await tab.read(
    `(() => { D.pending = pendingItems = [${item}]; hovering = true; render(); return content.innerHTML; })()`,
  );
  assert.match(html, /Needs you/);
  assert.match(html, /npm test/);
  assert.deepEqual(tab.errors, []);
});

test('every signal from the Mac has a listener', { skip }, async () => {
  const names = await tab.read(`Object.keys(heard)`);
  for (const name of [
    'onPttStart',
    'onPttStop',
    'onDictateStart',
    'onDictateStop',
    'onTalk',
    'onTyped',
    'onCue',
  ])
    assert.ok(names.includes(name), name);
});
