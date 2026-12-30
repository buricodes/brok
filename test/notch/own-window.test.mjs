import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BROWSER, fakeMac, NOTES } from '../helpers/fake-mac.mjs';
import { buildPart } from '../helpers/mac-app.mjs';

const PROGRAM = await buildPart('main/hands/index.ts');
const PAGE = 'https://example.com/domains';
const LEFT = { id: 1, workArea: { x: 0, y: 0, width: 2500, height: 1000 } };
const RIGHT = { id: 2, workArea: { x: 2500, y: 0, width: 1500, height: 900 } };
const TALL = { id: 3, workArea: { x: 4000, y: 0, width: 1000, height: 1900 } };
const windowOn = (id, title, front = false, pid = 0) => ({ id, windows: [{ title, front, pid }] });
const THEIRS = ['42', 2600, 20, 3900, 880, 'normal', 'Search'].join('\t');

let mac;
let hands;
let scripts;
let theirs;
const act = step => hands.run('act', { pid: BROWSER.pid, ...step });
const open = (target = PAGE) => act({ kind: 'open', target });
const did = () => mac.log.map(([name]) => name);

async function fresh() {
  ({ mac, hands } = fakeMac(PROGRAM));
  scripts = [];
  theirs = '';
  mac.front = BROWSER;
  mac.displays = [LEFT, RIGHT, TALL];
  mac.screens = [
    windowOn(1, 'Bees - YouTube - Audio playing', true),
    windowOn(2, 'Notes'),
    windowOn(3, 'Chat'),
  ];
  mac.script = (given, source) => {
    if (source.includes('repeat with w')) return theirs;
    const what = /make new (window|tab)/.exec(source)?.[1] || 'look';
    scripts.push([what, ...given]);
    if (source.includes('to front window') || given[0] === '42')
      return ['42', 2600, 20, 3900, 880, 'Search'].join('\n');
    return ['77', 2530, 20, 3970, 880, 'Domains'].join('\n');
  };
  await hands.run('begin', {});
  return { mac, hands };
}
beforeEach(fresh);

test('a page opens in a window of its own, on the screen nobody uses', async () => {
  assert.deepEqual(await open(), { ok: true });
  assert.deepEqual(scripts, [['window', '2530', '20', '3970', '880', PAGE]]);
  assert.deepEqual(mac.opened, []);
  assert.deepEqual(did(), ['userWindow', 'keepWindow', 'giveWindowBack']);
});

test('a playing video is the last place to go, also when the mouse is elsewhere', async () => {
  mac.mouse = { x: 2600, y: 10 };
  mac.screens[2].windows[0].front = true;
  mac.screens[0].windows[0].front = false;
  await open();
  assert.equal(scripts[0][1], '4020');
});

test('typing and pressing happen beside the user without waiting for them', async () => {
  await open();
  Object.assign(mac.touched, { idleMs: 0, stillMs: 0 });
  mac.log.length = 0;
  await act({ kind: 'focus', n: 2, label: 'Name' });
  await act({ kind: 'type', n: 2, text: 'Sam' });
  await act({ kind: 'press', n: 1, role: 'Button', label: 'Save' });
  assert.deepEqual(did(), ['focusField', 'typeInto', 'press']);
  assert.ok(mac.isAside);
});

test('a click by picture borrows the front and gives the window of the user back', async () => {
  await open();
  mac.under = { pid: BROWSER.pid, label: 'Save' };
  mac.log.length = 0;
  assert.deepEqual(await act({ kind: 'click', x: 100, y: 100, agreed: ['Save'] }), { ok: true });
  await hands.run('handBack');
  assert.deepEqual(did(), ['userWindow', 'activate', 'click', 'giveWindowBack']);
  assert.ok(mac.isAside);
});

test('a plain key never reaches the window of the user', async () => {
  await open();
  mac.log.length = 0;
  await act({ kind: 'key', keys: 'return' });
  assert.deepEqual(did(), ['userWindow', 'activate', 'key', 'giveWindowBack']);
  mac.front = NOTES;
  mac.log.length = 0;
  await act({ kind: 'key', keys: 'return' });
  assert.deepEqual(mac.log, [
    ['takeWindow', {}],
    ['key', { keys: 'return', pid: BROWSER.pid }],
  ]);
});

test('the next page is a tab in the same window', async () => {
  await open();
  await open('https://example.com/next');
  assert.deepEqual(scripts.at(-1), ['tab', '77', 'https://example.com/next']);
});

test('a window the user took over is left to them', async () => {
  await open();
  mac.isAside = false;
  await open('https://example.com/next');
  assert.equal(scripts.at(-1)[0], 'window');
});

test('a later job can go back to the window, until it is closed', async () => {
  await open();
  await hands.run('end');
  assert.equal(mac.own, null);
  assert.deepEqual(await hands.run('begin', {}), {
    ok: true,
    ownWindow: 'Domains',
    ownWindowApp: 'Brave',
  });
  assert.deepEqual(await open('own window'), { ok: true });
  assert.equal(mac.own, BROWSER.pid);
  mac.script = () => '';
  assert.match((await open('own window')).error, /not open any more/);
  assert.deepEqual(await hands.run('begin', {}), { ok: true, ownWindow: '', ownWindowApp: '' });
});

test('without the permission a page opens as before, and it is not asked again', async () => {
  let asked = 0;
  mac.scriptProblem = 'execution error: Not authorised to send Apple events (-1743)';
  mac.script = () => void asked++;
  assert.deepEqual(await open(), { ok: true });
  assert.deepEqual(await open(), { ok: true });
  assert.equal(asked, 1);
  assert.equal(mac.opened.length, 2);
});

const lookAtTheirs = () => {
  theirs = THEIRS;
  mac.mouse = { x: 2700, y: 100 };
};

test('a page stays off the window they look at while another screen is free', async () => {
  lookAtTheirs();
  mac.screens[1] = windowOn(2, 'Search', true, BROWSER.pid);
  await open();
  assert.deepEqual(scripts.at(-1).slice(0, 2), ['window', '4020']);
});

test('a page opens as a tab in the browser window they look at when no other screen is free', async () => {
  lookAtTheirs();
  mac.displays = [LEFT, RIGHT];
  mac.screens[1] = windowOn(2, 'Search', true, BROWSER.pid);
  assert.deepEqual(await open(), { ok: true });
  await open('https://example.com/next');
  assert.deepEqual(
    scripts.filter(([what]) => what !== 'look'),
    [
      ['tab', '42', PAGE],
      ['tab', '42', 'https://example.com/next'],
    ],
  );
});

test('a private window, a video or another app in front is left alone', async () => {
  for (const [line, screenNow] of [
    [THEIRS.replace('normal', 'incognito'), windowOn(2, 'Search', true, BROWSER.pid)],
    [THEIRS, windowOn(2, 'Bees - YouTube', true, BROWSER.pid)],
    [THEIRS, windowOn(2, 'Notes', true, NOTES.pid)],
  ]) {
    lookAtTheirs();
    theirs = line;
    mac.screens[1] = screenNow;
    scripts.length = 0;
    await hands.run('begin', {});
    await open();
    assert.ok(scripts.some(([what]) => what === 'window'));
    assert.ok(!scripts.some(([, id]) => id === '42'));
    await hands.run('end');
    ({ mac, hands } = await fresh());
  }
});

test('a window Brok was asked to put somewhere is the one used next', async () => {
  theirs = THEIRS;
  mac.screens[1] = windowOn(2, 'Short - YouTube', true, BROWSER.pid);
  await act({ kind: 'menu', path: ['Window', 'Move to Built-in Retina Display'] });
  await hands.run('end');
  await hands.run('begin', {});
  await open();
  assert.deepEqual(scripts.at(-1), ['tab', '42', PAGE]);
});

test('a page opens in their window when they ask for it there', async () => {
  lookAtTheirs();
  mac.screens[1] = windowOn(2, 'Search', true, BROWSER.pid);
  await hands.run('begin', { goal: 'Open the prices in this window' });
  await open();
  assert.deepEqual(scripts.at(-1), ['tab', '42', PAGE]);
});

test('a named screen gets a window of its own there, unless they ask for their tab', async () => {
  const bounds = each => ({ ...each, bounds: each.workArea });
  mac.displays = [LEFT, RIGHT, TALL].map(bounds);
  theirs = THEIRS;
  await hands.run('begin', { goal: 'Open the prices on my middle screen' });
  await open();
  assert.deepEqual(scripts.at(-1).slice(0, 2), ['window', '2530']);
  await hands.run('end');
  ({ mac, hands } = await fresh());
  mac.displays = [LEFT, RIGHT, TALL].map(bounds);
  theirs = THEIRS;
  await hands.run('begin', { goal: 'Open the prices in the same window on my middle screen' });
  await open();
  assert.deepEqual(scripts.at(-1), ['tab', '42', PAGE]);
});
