import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BROWSER, fakeMac, NOTES } from '../helpers/fake-mac.mjs';
import { buildPart } from '../helpers/mac-app.mjs';

const PROGRAM = await buildPart('main/hands/index.ts');
const SPOT = { x: 100, y: 100 };
let mac;
let hands;
const act = step => hands.run('act', { pid: NOTES.pid, ...step });
const press = keys => act({ kind: 'key', keys });
const count = name => mac.log.filter(([op]) => op === name).length;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

beforeEach(async () => {
  ({ mac, hands } = fakeMac(PROGRAM));
  await hands.run('begin', { speed: 'fast' });
  await hands.run('see', { patienceMs: 0 });
  mac.focusedRole = 'Window';
  mac.under = { pid: NOTES.pid, label: 'Canvas' };
  mac.front = BROWSER;
  await act({ kind: 'click', ...SPOT, agreed: ['Canvas'] });
});

test('a run of keys and text takes the front once and gives it back once', async () => {
  for (const keys of ['shift+a', 'return', 'g', 'z']) assert.deepEqual(await press(keys), { ok: true });
  assert.deepEqual(await act({ kind: 'type', text: '3' }), { ok: true });
  assert.deepEqual(await press('return'), { ok: true });
  assert.equal(count('activate'), 1);
  assert.equal(mac.front, NOTES);
  await hands.run('handBack');
  assert.equal(count('activate'), 2);
  assert.equal(mac.front, BROWSER);
  assert.deepEqual(mac.warped, [{ x: 5, y: 5 }]);
});
test('the mouse is only pointed again when it is somewhere else', async () => {
  await press('g');
  mac.mouse = SPOT;
  await press('z');
  assert.equal(count('hover'), 1);
});
test('the user gets everything back when the next step takes long', async () => {
  await press('g');
  await pause(800);
  assert.equal(mac.front, BROWSER);
  assert.equal(mac.warped.length, 1);
});
test('a step that works in the background gives the front back first', async () => {
  await press('g');
  await act({ kind: 'press', n: 1, role: 'Button', label: 'Save' });
  assert.equal(mac.front, BROWSER);
});
test('a control that only shows under the mouse can be pressed right after a click', async () => {
  const saveIt = { kind: 'press', n: 1, role: 'Button', label: 'Save' };
  await act(saveIt);
  assert.equal(mac.front, NOTES);
  assert.equal(mac.warped.length, 0);
  await pause(800);
  assert.equal(mac.front, BROWSER);
  await act(saveIt);
  assert.equal(mac.front, BROWSER);
});
test('the mouse stays when something new came up under a click', async () => {
  await act({ kind: 'click', ...SPOT, agreed: ['Canvas'] });
  mac.under = { pid: NOTES.pid, label: 'Add block' };
  assert.equal((await act({ kind: 'click', ...SPOT, agreed: ['Canvas'] })).covered.label, 'Add block');
  assert.equal(mac.warped.length, 0);
  assert.deepEqual(await act({ kind: 'click', ...SPOT, agreed: ['Add block'] }), { ok: true });
  assert.equal(count('activate'), 1);
});
test('moving the mouse gives the front back at once, and the mouse is left where they put it', async () => {
  await press('g');
  mac.touched.stillMs = 0;
  mac.mouse = { x: 400, y: 300 };
  await pause(100);
  assert.equal(mac.front, BROWSER);
  assert.equal(mac.warped.length, 0);
  assert.match((await press('z')).error, /moved the mouse in between.*not done/);
  const pressing = press('z');
  await pause(250);
  assert.equal(count('key'), 1);
  mac.touched.stillMs = 60_000;
  assert.deepEqual(await pressing, { ok: true });
});
test('a nudge from a resting hand changes nothing', async () => {
  mac.mouse = { x: 104, y: 103 };
  await press('g');
  mac.touched.stillMs = 0;
  await pause(100);
  assert.equal(mac.front, NOTES);
  assert.deepEqual(await press('z'), { ok: true });
  assert.equal(count('activate'), 1);
});
test('after a fresh look the moved mouse is no longer a reason to stop', async () => {
  await press('g');
  mac.touched.stillMs = 0;
  mac.mouse = { x: 400, y: 300 };
  await pause(100);
  await hands.run('see', { patienceMs: 0 });
  mac.touched.stillMs = 60_000;
  assert.deepEqual(await press('z'), { ok: true });
});
test('a key the user pressed in between is told, once', async () => {
  for (const wait of [0, 100]) {
    await press('g');
    Object.assign(mac.touched, { keys: 1, idleMs: 0 });
    await pause(wait);
    assert.match((await press('z')).error, /user clicked or typed/);
    assert.equal(mac.front, BROWSER);
    mac.touched.idleMs = 60_000;
    assert.deepEqual(await press('z'), { ok: true });
    await hands.run('handBack');
  }
});
test('escape and the end of the job give the front back', async () => {
  await press('g');
  mac.touched.escapes = 1;
  assert.deepEqual(await press('z'), { stopped: 'escape' });
  await pause(100);
  assert.equal(mac.front, BROWSER);
  mac.touched.escapes = 0;
  await press('z');
  await hands.run('end');
  assert.equal(mac.front, BROWSER);
});
