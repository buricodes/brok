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
test('a whole page is read in the background, never one of a password app', async () => {
  mac.front = BROWSER;
  const page = await hands.run('page');
  assert.deepEqual([page.ok, page.app, mac.front], [true, NOTES.name, BROWSER]);
  assert.deepEqual(mac.log, [['page', { pid: NOTES.pid }]]);
  const other = fakeMac(PROGRAM);
  other.mac.front = PASSWORDS;
  await other.hands.run('begin');
  assert.match((await other.hands.run('page')).error, /off limits/);
  assert.ok(!other.mac.log.some(([name]) => name === 'page'));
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
  await hands.run('handBack');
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
test('an app that draws its own fields gets plain keys where Brok clicked', async () => {
  mac.focusedRole = 'Window';
  mac.under = { pid: NOTES.pid, label: 'Canvas' };
  await act({ kind: 'click', x: 100, y: 100, agreed: ['Canvas'] });
  mac.log.length = 0;
  await act({ kind: 'key', keys: 'g' });
  assert.deepEqual(mac.log[0], ['hover', { x: 100, y: 100 }]);
  assert.ok(mac.log.some(([op, given]) => op === 'key' && given.keys === 'g' && !given.pid));
});
test('a key with a spot goes to the panel there, without a click', async () => {
  mac.focusedRole = 'Window';
  mac.under = { pid: NOTES.pid, label: 'Canvas' };
  await act({ kind: 'click', x: 100, y: 100, agreed: ['Canvas'] });
  mac.log.length = 0;
  await act({ kind: 'key', keys: 'g', x: 300, y: 200 });
  await act({ kind: 'key', keys: 'x' });
  const hovers = mac.log.filter(([op]) => op === 'hover').map(([, spot]) => spot);
  assert.deepEqual(hovers[0], { x: 300, y: 200 });
  assert.ok(hovers.every(({ x }) => x === 300));
  assert.ok(!did().includes('click'));
});
test('an app that draws its own fields gets the mouse back where Brok clicked before a shortcut', async () => {
  mac.focusedRole = 'Window';
  mac.under = { pid: NOTES.pid, label: 'Save' };
  await act({ kind: 'click', x: 100, y: 100, agreed: ['Save'] });
  await hands.run('handBack');
  mac.log.length = 0;
  await act({ kind: 'key', keys: 'cmd+v' });
  await hands.run('handBack');
  assert.deepEqual(mac.log, [
    ['hover', { x: 100, y: 100 }],
    ['key', { keys: 'cmd+v' }],
  ]);
  assert.equal(mac.warped.length, 2);
});
test('the mouse stays where it is when the app says which field has the focus', async () => {
  mac.under = { pid: NOTES.pid, label: 'Save' };
  await act({ kind: 'click', x: 100, y: 100, agreed: ['Save'] });
  mac.log.length = 0;
  await act({ kind: 'key', keys: 'cmd+v' });
  assert.deepEqual(did(), ['key']);
});
test('the mouse is not moved onto another window that covers the last click', async () => {
  mac.focusedRole = 'Window';
  mac.under = { pid: NOTES.pid, label: 'Save' };
  await act({ kind: 'click', x: 100, y: 100, agreed: ['Save'] });
  mac.under = { pid: BROWSER.pid, label: 'Save' };
  mac.log.length = 0;
  await act({ kind: 'key', keys: 'cmd+v' });
  assert.deepEqual(did(), ['key']);
});
test('scrolling falls back to the front', async () => {
  await act({ kind: 'scroll', x: 10, y: 100, dy: 200 });
  assert.deepEqual(did(), ['scrollIn']);
  mac.refuses.add('scrollIn');
  await act({ kind: 'scroll', x: 10, y: 100, dy: 200 });
  assert.deepEqual(did(), ['scrollIn', 'scrollIn', 'scroll']);
});
test('a drag brings its own app forward before it looks at what covers the two ends', async () => {
  const inNotes = mac.under;
  mac.front = BROWSER;
  Object.defineProperty(mac, 'under', {
    get: () => (mac.front === NOTES ? inNotes : { pid: BROWSER.pid, label: 'A video' }),
  });
  assert.equal(
    (await act({ kind: 'drag', x: 10, y: 100, toX: 50, toY: 100, agreed: [inNotes.label] })).ok,
    true,
  );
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
  await hands.run('handBack');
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
test('an app that is already open is used, also when macOS cannot find it by name', async () => {
  mac.openProblem = 'Unable to find application';
  assert.deepEqual(await openIn(NOTES, { target: 'google chrome' }), { ok: true });
  assert.equal((await hands.run('live', {})).app.name, 'Google Chrome');
  assert.deepEqual(await openIn(NOTES, { target: 'Nowhere' }), { error: 'Unable to find application' });
});
test('only a browser can be named, and only for web pages', async () => {
  const refused = await openIn(NOTES, { target: 'https://example.com', app: 'Terminal' });
  assert.match(refused.error, /not a browser/);
  assert.deepEqual(mac.opened, []);
  await openIn(NOTES, { target: '/tmp/a.sh', app: 'Terminal' });
  assert.deepEqual(mac.opened, [['-g', '/tmp/a.sh']]);
});
test('a file opens in the app that was named', async () => {
  assert.deepEqual(await openIn(NOTES, { target: '/tmp/costs.csv', app: 'chrome' }), { ok: true });
  assert.deepEqual(mac.opened, [['-g', '-a', 'chrome', '/tmp/costs.csv']]);
  assert.equal((await hands.run('live', {})).app.name, 'Google Chrome');
});
test('an app that could not open the file is not called open', async () => {
  mac.openProblem = 'Unable to find application';
  const result = await openIn(NOTES, { target: '/tmp/costs.csv', app: 'chrome' });
  assert.deepEqual(result, { error: 'Unable to find application' });
});
test('moving a window waits until the app shows one', async () => {
  let looks = 0;
  mac.windowCounts = () => (++looks > 3 ? 1 : 0);
  await act({ kind: 'place', app: 'Notes', screen: 'free' });
  assert.ok(looks > 3);
  assert.ok(did().includes('place'));
});
test('when the app Brok works in closes, it does not carry on in the one the user has in front', async () => {
  await hands.run('see', { patienceMs: 0 });
  mac.front = BROWSER;
  mac.running = mac.running.filter(app => app !== NOTES);
  const seen = await hands.run('see', { patienceMs: 0 });
  assert.deepEqual([seen.app, seen.closed, seen.items], ['', 'Notes', []]);
  assert.equal((await hands.run('live', {})).app, null);
  for (const pid of [undefined, NOTES.pid, BROWSER.pid])
    assert.match((await hands.run('act', { kind: 'key', keys: 'a', pid })).error, /changed/);
  const again = { ...NOTES, pid: 77 };
  mac.running.push(again);
  assert.equal((await hands.run('see', { patienceMs: 0 })).pid, 77);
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

test('the pointer is there from the first moment and stays until the job ends', async () => {
  const other = fakeMac(PROGRAM);
  await other.hands.run('begin', { speed: 'fast' });
  assert.equal(other.mac.shown[0].mood, 'think');
  await other.hands.run('see', { patienceMs: 0 });
  await other.hands.run('act', { pid: NOTES.pid, kind: 'press', n: 1, role: 'Button', label: 'Save' });
  assert.ok(other.mac.shown.every(Boolean));
  const press = other.mac.shown.find(({ mood }) => mood === 'press');
  assert.deepEqual([press.x, press.y, press.label], [100, 100, 'Save']);
  assert.equal(other.mac.shown.at(-1).mood, 'think');
});
test('the pointer goes along for typing and scrolling', async () => {
  mac.shown.length = 0;
  await act({ kind: 'type', text: 'Sam', n: 2 });
  await act({ kind: 'scroll', x: 50, y: 60, dy: 5 });
  const at = mood => mac.shown.find(shown => shown.mood === mood);
  assert.deepEqual([at('type').x, at('type').y], [100, 200]);
  assert.deepEqual([at('move').x, at('move').y], [50, 60]);
});
test('the pointer shows that it waits for a yes, and that it is done', async () => {
  await hands.run('waiting', { on: true });
  assert.equal(mac.shown.at(-1).mood, 'ask');
  await hands.run('waiting', { on: false });
  assert.equal(mac.shown.at(-1).mood, 'think');
  await hands.run('end', { done: true });
  assert.equal(mac.shown.at(-2).mood, 'done');
  assert.equal(mac.shown.at(-1), null);
});
test('an explanation stays while Brok thinks on', async () => {
  await act({ kind: 'point', x: 10, y: 20, label: 'Export is here' });
  await hands.run('see', { patienceMs: 0 });
  assert.equal(mac.shown.at(-1).label, 'Export is here');
});

test('a menu does not wait for the mouse to lie still, a click does', async () => {
  Object.assign(mac.touched, { idleMs: 5000, stillMs: 0 });
  assert.deepEqual(await act({ kind: 'menu', path: ['File', 'Save'] }), { ok: true });
  const clicking = act({ kind: 'click', x: 100, y: 100, agreed: ['Save'] });
  await new Promise(resolve => setTimeout(resolve, 250));
  assert.ok(!did().includes('click'));
  mac.touched.stillMs = 60_000;
  assert.deepEqual(await clicking, { ok: true });
});
test('the mouse is only put back when the user left it alone', async () => {
  const warps = () => mac.warped.length;
  await act({ kind: 'menu', path: ['File', 'Save'] });
  assert.equal(warps(), 0);
  await act({ kind: 'click', x: 100, y: 100, agreed: ['Save'] });
  await hands.run('handBack');
  assert.equal(warps(), 1);
  mac.onClick = () => (mac.touched.stillMs = 0);
  await act({ kind: 'click', x: 100, y: 100, agreed: ['Save'] });
  await hands.run('handBack');
  assert.equal(warps(), 1);
});
test('a key can be held down, and is always let go', async () => {
  const startedAt = Date.now();
  await act({ kind: 'key', keys: 'w', ms: 200 });
  assert.ok(Date.now() - startedAt >= 200);
  assert.deepEqual(
    mac.log.map(([, given]) => given.only),
    ['down', 'up'],
  );
  mac.log.length = 0;
  const holding = act({ kind: 'key', keys: 'w', ms: 5000 });
  await new Promise(resolve => setTimeout(resolve, 60));
  await hands.run('cancel');
  await holding;
  assert.equal(mac.log.at(-1)[1].only, 'up');
});

test('it knows what is on each screen and what was used last, without Brok or password apps', async () => {
  mac.displays = [
    {
      id: 1,
      bounds: { x: 0, y: 0, width: 1500, height: 900 },
      workArea: { x: 0, y: 0, width: 1500, height: 900 },
    },
    {
      id: 2,
      bounds: { x: 1500, y: 0, width: 1500, height: 900 },
      workArea: { x: 1500, y: 0, width: 1500, height: 900 },
    },
  ];
  mac.screens = [
    {
      id: 1,
      windows: [
        { app: 'Passwords', pid: PASSWORDS.pid },
        { app: 'Notes', pid: NOTES.pid },
      ],
    },
    { id: 2, windows: [{ app: 'Brave', pid: BROWSER.pid }] },
  ];
  mac.recent = [
    { ...BROWSER, at: Date.now() - 3000 },
    { ...PASSWORDS, at: Date.now() },
  ];
  const { screens, recent } = await hands.run('pointed');
  assert.deepEqual(screens, [
    { place: 'the left screen', hasMouse: true, app: 'Notes' },
    { place: 'the right screen', hasMouse: false, app: 'Brave' },
  ]);
  assert.deepEqual(recent, [{ app: 'Brave', secondsAgo: 3 }]);
});
test('a cell of a table is pressed from behind, and only clicked when that did not take', async () => {
  mac.front = BROWSER;
  const cell = { kind: 'press', n: 1, role: 'Cell', label: 'Save' };
  assert.deepEqual(await act(cell), { ok: true });
  assert.deepEqual(did(), ['press']);
  mac.log.length = 0;
  mac.refuses.add('press');
  await act(cell);
  assert.deepEqual(did(), ['press', 'activate', 'click', 'taken']);
});

test('a cell is clicked again when the first click only woke the table', async () => {
  mac.refuses.add('press');
  const cell = { kind: 'press', n: 1, role: 'Cell', label: 'Save' };
  let asked = 0;
  mac.taken = () => ({ ok: ++asked > 1, tells: true });
  assert.deepEqual(await act(cell), { ok: true });
  assert.equal(did().filter(op => op === 'click').length, 2);
  mac.taken = () => ({ ok: false, tells: true });
  assert.match((await act(cell)).error, /did not get selected/);
  mac.log.length = 0;
  mac.taken = () => ({ ok: false, tells: false });
  assert.deepEqual(await act(cell), { ok: true });
  assert.equal(did().filter(op => op === 'click').length, 1);
});

test('one row for a table goes in cell by cell, elsewhere it is pasted', async () => {
  mac.refuses.add('typeInto');
  const rowIn = async role => {
    mac.log.length = 0;
    mac.focusedRole = role;
    await act({ kind: 'type', text: 'Total\t=SUM(B2:B4)\n' });
    return mac.log
      .filter(([op]) => op === 'type' || op === 'key')
      .map(([, given]) => given.text || given.keys);
  };
  assert.deepEqual(await rowIn('Table'), ['Total', 'tab', '=SUM(B2:B4)', 'return']);
  assert.deepEqual(await rowIn('TextArea'), ['cmd+v']);
});

test('in an editor made of lines the cursor is placed with a real click at the end of the line', async () => {
  mac.line = { ok: false, line: { x: 300, y: 200, text: 'Plan tomorrow' } };
  mac.under = { pid: NOTES.pid, role: 'StaticText', label: 'Plan tomorrow' };
  assert.deepEqual(await act({ kind: 'focus', n: 2, label: 'Name' }), { ok: true });
  const clicks = () => mac.log.filter(([op]) => op === 'click').map(([, { x, y }]) => [x, y]);
  assert.deepEqual(clicks(), [[300, 200]]);
  const typing = { kind: 'type', n: 2, text: ' early' };
  assert.match((await act(typing)).error, /did not take that text/);
  mac.tail = 'Plan tomorrow early';
  assert.deepEqual(await act(typing), { ok: true });
  assert.equal(clicks().length, 3);
});
test('typing waits until the page has put the cursor in a field', async () => {
  mac.refuses.add('typeInto');
  let looks = 0;
  Object.defineProperty(mac, 'focusedRole', {
    configurable: true,
    get: () => (++looks < 4 ? 'WebArea' : 'TextArea'),
  });
  await act({ kind: 'type', text: 'Set up' });
  assert.ok(looks >= 4);
  assert.ok(did().includes('type'));
});

test('a page that hides its cursor is brought forward before Brok says there is none', async () => {
  mac.intoField = { error: 'front', isUnsure: true };
  mac.focusedRole = 'TextArea';
  assert.deepEqual(await act({ kind: 'type', text: 'Pack bags' }), { ok: true });
  assert.equal(did().at(-1), 'type');
  mac.log.length = 0;
  assert.match((await act({ kind: 'type', text: 'Hello\n' })).error, /Nothing is focused/);
  mac.focusedRole = undefined;
  assert.match((await act({ kind: 'type', text: 'Pack bags' })).error, /Nothing is focused/);
  assert.ok(!did().includes('type'));
});
