import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BROWSER, fakeMac, NOTES, PASSWORDS } from '../helpers/fake-mac.mjs';
import { buildPart } from '../helpers/mac-app.mjs';

const PROGRAM = await buildPart('main/hands/index.ts');
const display = (id, x, more) => {
  const area = { x, y: 0, width: 1000, height: 800 };
  return { id, workArea: area, bounds: area, ...more };
};
const MACBOOK = display(1, 0, { internal: true });
const TALL = display(2, 1000);
const WIDE = display(3, 2000);
const CHAT = { pid: 40, name: 'Google Chat', bundleId: 'com.google.chat' };
const XCODE = { pid: 50, name: 'Xcode', bundleId: 'com.apple.dt.Xcode' };
const window = (app, x, front = false) => ({
  app: app.name,
  pid: app.pid,
  title: app.name,
  front,
  frame: { x, y: 0, w: 900, h: 700 },
});

let mac;
let hands;
const startsWith = async goal => {
  await hands.run('begin', { goal });
  return (await hands.run('see', { patienceMs: 0 })).app;
};
const moves = () => mac.log.filter(([op]) => op === 'place').map(([, { pid, x, fill }]) => [pid, x, fill]);

beforeEach(() => {
  ({ mac, hands } = fakeMac(PROGRAM));
  mac.running = [NOTES, BROWSER, PASSWORDS, CHAT];
  mac.displays = [WIDE, MACBOOK, TALL];
  mac.mouse = { x: 2500, y: 100 };
  mac.screens = [
    { id: 1, windows: [window(BROWSER, 0)] },
    { id: 2, windows: [window(CHAT, 1000)] },
    { id: 3, windows: [window(NOTES, 2000, true)] },
  ];
});

test('a job starts in the app the words name, not in the one in front', async () => {
  for (const [goal, app] of [
    ['Check the prices in Brave', 'Brave'],
    ['open my chat and read the last message', 'Google Chat'],
    ['Move the notes from Google Chat into a list', 'Google Chat'],
    ['In the app Brave, press New', 'Brave'],
    ['Use the application called Google Chat', 'Google Chat'],
    ['Bravery in the news', 'Notes'],
    ['Open Passwords', 'Notes'],
    ['Play some jazz', 'Notes'],
    ['', 'Notes'],
  ])
    assert.equal(await startsWith(goal), app, goal);
});

test('naming a screen starts with what is on it', async () => {
  for (const [goal, app] of [
    ['What does it say on my MacBook screen?', 'Brave'],
    ['Read the retina display', 'Brave'],
    ['Look at the left screen', 'Brave'],
    ['Explain what is on the middle monitor', 'Google Chat'],
    ['Look at the right screen', 'Notes'],
    ['Not on the left screen please', 'Notes'],
    ['Do it on a free screen', 'Notes'],
  ])
    assert.equal(await startsWith(goal), app, goal);
});

test('a window goes to the screen that was named, also from behind', async () => {
  await startsWith('Tidy up');
  const place = step => hands.run('act', { kind: 'place', pid: NOTES.pid, ...step });
  assert.deepEqual(await place({ app: 'Brave', screen: 'macbook', fill: true }), { ok: true });
  await place({ screen: 'middle' });
  assert.deepEqual(moves(), [
    [BROWSER.pid, 0, true],
    [BROWSER.pid, 1000, false],
  ]);
  assert.equal(mac.front, NOTES);
  assert.match((await place({ app: 'Passwords', screen: 'left' })).error, /off limits/);
  assert.match((await place({ app: 'Figma', screen: 'left' })).error, /not open/);
  mac.displays = [WIDE, TALL];
  assert.match((await place({ app: 'Brave', screen: 'macbook' })).error, /no such screen/);
});

const launchXcode = () => {
  mac.onOpen = () => mac.running.push(XCODE);
  return hands.run('act', { kind: 'open', target: 'Xcode' });
};

test('an app Brok starts goes to a screen nobody uses', async () => {
  await startsWith('Start Xcode');
  assert.deepEqual(await launchXcode(), { ok: true });
  assert.equal(moves().length, 1);
  assert.notEqual(moves()[0][1], WIDE.workArea.x);
});

test('an app Brok starts goes to the screen that was named', async () => {
  await startsWith('Start Xcode on the middle screen');
  await launchXcode();
  assert.deepEqual(moves(), [[XCODE.pid, 1000, false]]);
});

test('an app that was open already stays where it is, and one screen is never left', async () => {
  await startsWith('Open Google Chat');
  await hands.run('act', { kind: 'open', target: 'Google Chat' });
  assert.deepEqual(moves(), []);
  mac.displays = [WIDE];
  await launchXcode();
  assert.deepEqual(moves(), []);
});

test('an app is quit without coming to the front', async () => {
  await startsWith('Close Brave');
  assert.deepEqual(await hands.run('act', { kind: 'quit', app: 'Brave' }), { ok: true });
  assert.ok(!mac.running.includes(BROWSER));
  assert.equal(mac.activations, 0);
  assert.equal((await hands.run('see', { patienceMs: 0 })).app, 'Notes');
  assert.match((await hands.run('act', { kind: 'quit', app: 'Passwords' })).error, /off limits/);
});

test('a short follow up starts in the app of the job before it', async () => {
  const startsAfter = async (goal, lastApp) => {
    await hands.run('begin', { goal, lastApp });
    return (await hands.run('see', { patienceMs: 0 })).app;
  };
  assert.equal(await startsAfter('Never mind. Close it.', 'Google Chat'), 'Google Chat');
  assert.equal(await startsAfter('Close it in Brave', 'Google Chat'), 'Brave');
  assert.equal(await startsAfter('Play some jazz', 'Google Chat'), 'Notes');
  assert.equal(await startsAfter('Close it', 'Xcode'), 'Notes');
});
