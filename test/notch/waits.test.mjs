import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fakeMac, NOTES } from '../helpers/fake-mac.mjs';
import { buildPart } from '../helpers/mac-app.mjs';

const PROGRAM = await buildPart('main/hands/index.ts');
let mac;
let hands;
let startedAt;
const passed = () => Date.now() - startedAt;
const waits = async ms => {
  startedAt = Date.now();
  assert.deepEqual(await hands.run('act', { pid: NOTES.pid, kind: 'wait', ms }), { ok: true });
  return passed();
};

beforeEach(async () => {
  ({ mac, hands } = fakeMac(PROGRAM));
  mac.picture = () => 10;
  await hands.run('begin', {});
  await hands.run('see', { patienceMs: 0 });
  await hands.run('shot');
});

test('a wait ends once the window has changed and is still again', async () => {
  mac.picture = () => (passed() < 500 ? 10 : 200);
  const ms = await waits(4000);
  assert.ok(ms > 900 && ms < 1800, `${ms}`);
});
test('a change that came before the wait counts too', async () => {
  mac.picture = () => 200;
  const ms = await waits(4000);
  assert.ok(ms < 1200, `${ms}`);
});
test('a window that keeps moving or never changes is waited for in full', async () => {
  let shade = 0;
  mac.picture = () => (shade = (shade + 60) % 250);
  assert.ok((await waits(1500)) >= 1490);
  await hands.run('shot');
  const last = shade;
  mac.picture = () => last;
  assert.ok((await waits(1500)) >= 1490);
});
test('an app that is too busy to answer is waited for, even when its picture is still', async () => {
  mac.answersAfter = 400;
  mac.picture = () => 200;
  assert.ok((await waits(1500)) >= 1490);
});
test('without a picture, or for a short pause, the wait is exact', async () => {
  mac.picture = () => 200;
  const short = await waits(300);
  assert.ok(short >= 290 && short < 500, `${short}`);
  mac.picture = null;
  assert.ok((await waits(1000)) >= 990);
});
test('stopping the job ends the wait', async () => {
  setTimeout(() => (mac.touched.escapes = 1), 300);
  assert.ok((await waits(4000)) < 900);
});
