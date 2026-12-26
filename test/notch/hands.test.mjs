import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BROWSER, fakeMac, NOTES, PASSWORDS } from '../helpers/fake-mac.mjs';
import { buildPart } from '../helpers/mac-app.mjs';

const PROGRAM = process.env.BROK_HANDS || (await buildPart('main/hands/index.ts'));
let mac;
let hands;
const act = step => hands.run('act', { pid: NOTES.pid, ...step });
const did = () => mac.log.map(([name]) => name);

beforeEach(async () => {
  ({ mac, hands } = fakeMac(PROGRAM));
  await hands.run('begin', { speed: 'fast' });
  await hands.run('see', { patienceMs: 0 });
  mac.log.length = 0;
});

test('nothing starts without the permission', async () => {
  const other = fakeMac(PROGRAM);
  other.mac.trusted = false;
  assert.deepEqual(await other.hands.run('begin'), { error: 'accessibility' });
});
test('a button is pressed in the background', async () => {
  mac.front = BROWSER;
  assert.deepEqual(await act({ kind: 'press', n: 1, role: 'Button', label: 'Save' }), { ok: true });
  assert.deepEqual(did(), ['press']);
  assert.equal(mac.front, BROWSER);
});
test('a button that changed its name is not pressed', async () => {
  const result = await act({ kind: 'press', n: 1, role: 'Button', label: 'Cancel' });
  assert.match(result.error, /screen changed/);
  assert.deepEqual(did(), []);
});
test('a step for another app is refused', async () => {
  const result = await hands.run('act', {
    kind: 'press',
    pid: BROWSER.pid,
    n: 1,
    role: 'Button',
    label: 'Save',
  });
  assert.match(result.error, /screen changed/);
  assert.deepEqual(did(), []);
});
test('password apps are never read or used', async () => {
  const other = fakeMac(PROGRAM);
  other.mac.front = PASSWORDS;
  await other.hands.run('begin');
  const seen = await other.hands.run('see', {});
  assert.deepEqual([seen.offLimits, seen.items], [true, []]);
  const result = await other.hands.run('act', {
    kind: 'press',
    pid: PASSWORDS.pid,
    n: 1,
    role: 'Button',
    label: 'Save',
  });
  assert.match(result.error, /holds passwords/);
  assert.equal((await other.hands.run('live', {})).offLimits, true);
});
test('no picture is taken while a password app is open', async () => {
  mac.passwordsOpen = true;
  assert.match((await hands.run('shot')).error, /password app is open/);
});
test('escape stops every step', async () => {
  mac.touched.escapes = 1;
  assert.deepEqual(await act({ kind: 'press', n: 1, role: 'Button', label: 'Save' }), { stopped: 'escape' });
  assert.deepEqual(await hands.run('quiet'), { stopped: 'escape' });
  assert.deepEqual(did(), []);
});
test('cancel stops every step', async () => {
  await hands.run('cancel');
  assert.deepEqual(await act({ kind: 'type', text: 'hi' }), { stopped: 'stop' });
  assert.deepEqual(await hands.run('touched'), { stopped: 'stop' });
});
test('after the job nothing works any more', async () => {
  await hands.run('end');
  assert.deepEqual(await act({ kind: 'press', n: 1, role: 'Button', label: 'Save' }), { stopped: 'ended' });
  assert.deepEqual(mac.shown.at(-1), null);
});
test('a click brings the app forward and gives the old one back', async () => {
  mac.front = BROWSER;
  assert.deepEqual(await act({ kind: 'click', x: 100, y: 100, agreed: ['Save'] }), { ok: true });
  assert.deepEqual(mac.log, [
    ['activate', { pid: NOTES.pid }],
    ['click', { x: 100, y: 100, count: 1, right: false }],
    ['activate', { pid: BROWSER.pid }],
  ]);
  assert.equal(mac.front, BROWSER);
});
test('a click on something else than agreed is not made', async () => {
  mac.under = { pid: NOTES.pid, role: 'Button', label: 'Delete' };
  const result = await act({ kind: 'click', x: 100, y: 100, agreed: ['Save'] });
  assert.deepEqual(result, { covered: { role: 'Button', label: 'Delete' } });
  assert.ok(!did().includes('click'));
});
test('a click never lands on another window, on Brok or under the notch', async () => {
  mac.under = { pid: BROWSER.pid, label: 'Save' };
  assert.match((await act({ kind: 'click', x: 100, y: 100, agreed: ['Save'] })).error, /Another window/);
  mac.under = { own: true };
  assert.match((await act({ kind: 'click', x: 100, y: 100, agreed: ['Save'] })).error, /Brok's own window/);
  assert.match((await act({ kind: 'click', x: 350, y: 10, agreed: ['Save'] })).error, /notch covers/);
  assert.ok(!did().includes('click'));
});
test('typing goes in behind, without taking the front', async () => {
  mac.front = BROWSER;
  await act({ kind: 'focus', n: 2, label: 'Name' });
  assert.deepEqual(await act({ kind: 'type', text: 'Sam' }), { ok: true });
  assert.deepEqual(mac.log.at(-1), ['typeInto', { pid: NOTES.pid, text: 'Sam', replace: false }]);
  assert.equal(mac.front, BROWSER);
});
test('a field that refuses the focus is still the one typed into', async () => {
  mac.refuses.add('focusField');
  const focused = await act({ kind: 'focus', n: 2, label: 'Name' });
  assert.deepEqual(focused, { error: 'refused' });
});
test('a password field is refused', async () => {
  mac.items[2].secure = true;
  assert.deepEqual(await act({ kind: 'focus', n: 2, label: 'Name' }), { error: 'secure' });
});
test('long text is pasted and the clipboard comes back', async () => {
  mac.refuses.add('typeInto');
  await act({ kind: 'type', text: 'line one\nline two' });
  assert.deepEqual(mac.log.at(-1), ['key', { keys: 'cmd+v' }]);
  assert.equal(mac.clipboard.text, 'mine');
});
test('short text is typed when the field needs the front', async () => {
  mac.refuses.add('typeInto');
  await act({ kind: 'type', text: 'short', replace: true });
  assert.deepEqual(did(), ['typeInto', 'key', 'type']);
});
test('a plain key goes to the app, a shortcut needs the front', async () => {
  await act({ kind: 'key', keys: 'return' });
  assert.deepEqual(mac.log.pop(), ['key', { keys: 'return', pid: NOTES.pid }]);
  await act({ kind: 'key', keys: 'cmd+s' });
  assert.deepEqual(mac.log.pop(), ['key', { keys: 'cmd+s' }]);
});
test('scrolling falls back to the front', async () => {
  await act({ kind: 'scroll', x: 10, y: 100, dy: 200 });
  assert.deepEqual(did(), ['scrollIn']);
  mac.refuses.add('scrollIn');
  await act({ kind: 'scroll', x: 10, y: 100, dy: 200 });
  assert.deepEqual(did(), ['scrollIn', 'scrollIn', 'scroll']);
});
test('a drag needs both ends in the app', async () => {
  assert.match(
    (await act({ kind: 'drag', x: 10, y: 100, toX: 350, toY: 10, agreed: ['Save'] })).error,
    /notch covers/,
  );
  assert.deepEqual(await act({ kind: 'drag', x: 10, y: 100, toX: 50, toY: 100, agreed: ['Save'] }), {
    ok: true,
  });
});
test('a menu item is chosen in front', async () => {
  await act({ kind: 'menu', path: ['File', 'Save'] });
  assert.deepEqual(mac.log.at(-1), ['menu', { pid: NOTES.pid, path: ['File', 'Save'] }]);
});
test('an app that is slow to come forward is asked again', async () => {
  mac.front = BROWSER;
  mac.ignoresActivate = 1;
  assert.deepEqual(await act({ kind: 'click', x: 100, y: 100, agreed: ['Save'] }), { ok: true });
  assert.deepEqual(did(), ['activate', 'activate', 'click', 'activate']);
});
test('an app that never comes forward is not clicked', async () => {
  mac.front = BROWSER;
  mac.ignoresActivate = 99;
  const result = await act({ kind: 'click', x: 100, y: 100, agreed: ['Save'] });
  assert.equal(result.error, 'Notes did not come to the front.');
  assert.ok(!did().includes('click'));
});
test('a spot is read inside the app Brok works in, also when it is covered', async () => {
  mac.under = { own: true };
  const { under } = await hands.run('live', { x: 100, y: 100 });
  assert.deepEqual(under, { role: 'Button', label: 'Save', pid: NOTES.pid });
});
test('finding text happens behind, and says when it is not there', async () => {
  mac.front = BROWSER;
  assert.deepEqual(await act({ kind: 'find', text: 'Budget' }), { ok: true });
  assert.deepEqual(mac.log, [['reveal', { pid: NOTES.pid, text: 'Budget' }]]);
  mac.reveal = () => ({ error: 'none' });
  assert.match((await act({ kind: 'find', text: 'Budget' })).error, /“Budget” is not in this window/);
  mac.reveal = () => ({ error: 'stuck' });
  assert.match((await act({ kind: 'find', text: 'Budget' })).error, /could not be brought into view/);
});
const CHROME = { pid: 40, name: 'Google Chrome', bundleId: 'com.google.Chrome' };
const openIn = async (app, step) => {
  mac.running.push(CHROME);
  mac.front = app;
  await hands.run('end');
  await hands.run('begin', {});
  return hands.run('act', { kind: 'open', pid: app.pid, ...step });
};
test('a link opens in the browser the job is in, not in the usual one', async () => {
  assert.deepEqual(await openIn(CHROME, { target: 'https://example.com' }), { ok: true });
  assert.deepEqual(mac.opened, [['-g', '-b', CHROME.bundleId, 'https://example.com']]);
  assert.equal((await hands.run('live', {})).app.name, 'Google Chrome');
});
test('a link opens in the browser the user named', async () => {
  assert.deepEqual(await openIn(NOTES, { target: 'https://example.com', app: 'chrome' }), { ok: true });
  assert.deepEqual(mac.opened, [['-g', '-b', CHROME.bundleId, 'https://example.com']]);
  assert.equal((await hands.run('live', {})).app.name, 'Google Chrome');
});
test('outside a browser a link opens in the usual one', async () => {
  await openIn(NOTES, { target: 'https://example.com' });
  assert.deepEqual(mac.opened, [['-g', 'https://example.com']]);
  assert.equal((await hands.run('live', {})).app.name, 'Brave');
});
test('only a browser can be named, and only for web pages', async () => {
  const refused = await openIn(NOTES, { target: 'https://example.com', app: 'Terminal' });
  assert.match(refused.error, /not a browser/);
  assert.deepEqual(mac.opened, []);
  await openIn(NOTES, { target: '/tmp/a.sh', app: 'Terminal' });
  assert.deepEqual(mac.opened, [['-g', '/tmp/a.sh']]);
});
test('an unknown step does nothing', async () =>
  assert.match((await act({ kind: 'explode' })).error, /Unknown step/));
test('showing somebody where to click waits for their own click', async () => {
  const waiting = hands.run('teach', { x: 10, y: 10, w: 50, h: 20, label: 'Here' });
  setTimeout(() => (mac.touched.click = { seq: 1, x: 20, y: 15 }), 60);
  assert.deepEqual(await waiting, { ok: true });
  assert.equal(mac.marks[0].add[0].kind, 'ring');
  assert.deepEqual(mac.marks.at(-1), { clear: true });
});
test('a click somewhere else is told', async () => {
  const waiting = hands.run('teach', { x: 10, y: 10, w: 50, h: 20 });
  setTimeout(() => (mac.touched.click = { seq: 1, x: 400.4, y: 300 }), 60);
  assert.deepEqual(await waiting, { elsewhere: { x: 400, y: 300 } });
});
test('what the mouse rests on leaves password apps out', async () => {
  mac.pointing = [
    { label: 'Song', bundleId: 'com.spotify.client' },
    { label: 'Bank', bundleId: PASSWORDS.bundleId },
  ];
  const { under, during, app } = await hands.run('pointed');
  assert.deepEqual([under.label, during, app], ['Save', [{ label: 'Song' }], 'Notes']);
});
test('cards and marks are passed on', async () => {
  assert.deepEqual(await hands.run('card', { card: {} }), { error: 'No card.' });
  await hands.run('card', { card: { title: 'Plan' } });
  assert.deepEqual(mac.cards, [{ title: 'Plan' }]);
  await hands.run('draw', { marks: [{ kind: 'box' }] });
  assert.deepEqual(mac.marks, [{ add: [{ kind: 'box' }], replace: false }]);
});
