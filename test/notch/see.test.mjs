import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BROWSER, fakeMac } from '../helpers/fake-mac.mjs';
import { buildPart } from '../helpers/mac-app.mjs';

const PROGRAM = await buildPart('main/hands/index.ts');
const items = (...labels) => ({ items: labels.map((label, n) => ({ n, role: 'Button', label })) });
const OLD = items('a', 'b', 'c', 'd');
const NEW = items('e', 'f', 'g', 'h', 'i');

let mac;
let hands;
const see = async (given = {}) => {
  mac.looks = 0;
  const started = Date.now();
  const seen = await hands.run('see', { patienceMs: 2200, ...given });
  return { labels: seen.items.map(({ label }) => label).join(''), ms: Date.now() - started };
};

beforeEach(async () => {
  ({ mac, hands } = fakeMac(PROGRAM));
  mac.trees = () => OLD;
  await hands.run('begin', {});
  await see();
});

test('a window that is still is read quickly', async () => {
  assert.ok((await see()).ms < 300);
});

test('after a click it waits for the new page instead of reading the old one', async () => {
  mac.trees = looks => (looks < 3 ? OLD : NEW);
  const { labels, ms } = await see({ changed: true });
  assert.equal(labels, 'efghi');
  assert.ok(ms < 900, `${ms}`);
});

test('a click that changes nothing costs little', async () => {
  const { labels, ms } = await see({ changed: true });
  assert.equal(labels, 'abcd');
  assert.ok(ms >= 550 && ms < 1000, `${ms}`);
});

test('a clock or a counter that keeps moving does not hold it up', async () => {
  const names = Array.from({ length: 20 }, (_, n) => `row ${n}`);
  mac.trees = looks => items(...names, `${looks} seconds ago`);
  assert.ok((await see({ changed: true })).ms < 400);
});

test('a page that is still loading, or still blank, is waited for', async () => {
  const page = { url: 'https://example.com/', loaded: true };
  mac.trees = looks => {
    if (looks < 4) return { ...OLD, title: 'Untitled', page: { url: 'about:blank', loaded: true } };
    return looks < 8 ? { ...OLD, title: 'Shop', page: { ...page, loaded: false } } : { ...NEW, page };
  };
  assert.equal((await see({ changed: true, patienceMs: 5000 })).labels, 'efghi');
});

test('a page that never says it is ready is used once it is full', async () => {
  const names = Array.from({ length: 70 }, (_, n) => `row ${n}`);
  mac.trees = () => ({ ...items(...names), page: { url: 'https://example.com/', loaded: false } });
  assert.ok((await see({ changed: true })).ms < 400);
});

test('one line that ticks is not taken for the new page', async () => {
  const rest = Array.from({ length: 12 }, (_, n) => `row ${n}`);
  mac.trees = looks => items(...rest, `tick ${looks}`);
  await see();
  mac.trees = looks => (looks < 4 ? items(...rest, `tock ${looks}`) : NEW);
  assert.equal((await see({ changed: true })).labels, 'efghi');
});

test('a page that is on its way in Brok’s own window is waited for', async () => {
  let isLoading = true;
  mac.front = BROWSER;
  mac.script = (given, source) =>
    /loading of active tab/.test(source) ? `${isLoading}` : '77\n0\n0\n800\n600\nShop';
  await hands.run('act', { pid: BROWSER.pid, kind: 'open', target: 'https://example.com/' });
  const page = { url: 'https://example.com/', loaded: true };
  mac.trees = () => ({ ...OLD, page });
  await see();
  setTimeout(() => {
    mac.trees = () => ({ ...NEW, page });
    isLoading = false;
  }, 1000);
  const { labels, ms } = await see({ changed: true });
  assert.equal(labels, 'efghi');
  assert.ok(ms < 1500, `${ms}`);
});

test('a new tab without a page yet is waited for', async () => {
  mac.front = BROWSER;
  await hands.run('end');
  await hands.run('begin', {});
  const page = { url: 'https://example.com/', loaded: true };
  mac.trees = looks => (looks < 4 ? { ...OLD, title: 'Untitled' } : { ...NEW, page });
  assert.equal((await see({ changed: true })).labels, 'efghi');
});

test('a browser that shows no page at all is not waited for once nothing moves', async () => {
  mac.front = BROWSER;
  await hands.run('begin', {});
  mac.trees = () => OLD;
  const waking = await see({ changed: true, patienceMs: 5000 });
  assert.ok(waking.ms >= 2500 && waking.ms < 3300, `${waking.ms}`);
  const { labels, ms } = await see({ changed: true, patienceMs: 5000 });
  assert.equal(labels, 'abcd');
  assert.ok(ms >= 1100 && ms < 2000, `${ms}`);
});

test('the first look at a browser waits until it shows its page', async () => {
  const page = { url: 'https://example.com/', loaded: true };
  ({ mac, hands } = fakeMac(PROGRAM));
  mac.front = BROWSER;
  mac.trees = looks => (looks < 5 ? OLD : { ...NEW, page });
  await hands.run('begin', {});
  const first = await see({ patienceMs: 0 });
  assert.equal(first.labels, 'efghi');
  assert.ok(first.ms < 1200, `${first.ms}`);
});

test('a browser is woken when the user starts speaking, and is then ready at once', async () => {
  ({ mac, hands } = fakeMac(PROGRAM));
  mac.front = BROWSER;
  mac.trees = () => OLD;
  await hands.run('wake', { lastApp: '' });
  assert.deepEqual(mac.log, [['wake', { pid: BROWSER.pid }]]);
  mac.log.length = 0;
  await hands.run('wake', { lastApp: 'Notes' });
  assert.deepEqual(mac.log, []);
  await new Promise(resolve => setTimeout(resolve, 2700));
  await hands.run('begin', {});
  assert.ok((await see({ patienceMs: 0 })).ms < 200);
});

test('a browser is left awake after a job, for what comes next', async () => {
  ({ mac, hands } = fakeMac(PROGRAM));
  await hands.run('begin', {});
  await hands.run('end', {});
  assert.ok(!mac.log.some(([op]) => op === 'release'));
});

test('an app that draws itself is waited for by its picture once Brok knows it has no list', async () => {
  const since = Date.now();
  mac.picture = () => 10;
  mac.trees = () => items('close');
  assert.ok((await see({ changed: true })).ms >= 2100);
  await hands.run('shot');
  const clicked = Date.now();
  mac.picture = () => (Date.now() - clicked < 400 ? 10 : 200);
  const { ms } = await see({ changed: true });
  assert.ok(ms >= 600 && ms < 1100, `${ms}, ${Date.now() - since}`);
  await hands.run('shot');
  const unchanged = await see({ changed: true });
  assert.ok(unchanged.ms >= 550 && unchanged.ms < 1000, `${unchanged.ms}`);
  let shade = 0;
  mac.picture = () => (shade = (shade + 60) % 250);
  assert.ok((await see({ changed: true })).ms >= 2100);
});

test('a window with a real list in such an app is read as a list again', async () => {
  mac.picture = () => 10;
  mac.trees = () => items('close');
  await see({ changed: true });
  mac.trees = () => NEW;
  assert.equal((await see({ changed: true })).labels, 'efghi');
  assert.ok((await see()).ms < 300);
});

test('after several presses it waits for what the last one brings', async () => {
  const press = n =>
    hands.run('act', { kind: 'press', pid: mac.front.pid, n, role: 'Button', label: 'Save' });
  const TICKED = items('a', 'b', 'c', 'ticked');
  let list = OLD;
  mac.trees = () => list;
  await see();
  await press(1);
  list = TICKED;
  await press(2);
  setTimeout(() => (list = NEW), 300);
  assert.equal((await see({ changed: true })).labels, 'efghi');
});
