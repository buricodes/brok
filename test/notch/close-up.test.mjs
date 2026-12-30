import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fakeMac } from '../helpers/fake-mac.mjs';
import { buildPart } from '../helpers/mac-app.mjs';

const PROGRAM = await buildPart('main/hands/index.ts');
let mac;
let hands;

beforeEach(async () => {
  ({ mac, hands } = fakeMac(PROGRAM));
  mac.picture = () => 10;
  await hands.run('begin', {});
  await hands.run('see', { patienceMs: 0 });
});

test('a close-up is cut out of the window and says where it lies', async () => {
  const shot = await hands.run('shot', { region: { x: 200, y: 150, w: 400, h: 300 } });
  assert.deepEqual(mac.cuts, [{ x: 25, y: 20, width: 50, height: 40 }]);
  assert.deepEqual([shot.originX, shot.originY, shot.perPixel * shot.width], [200, 150, 400]);
});
test('a close-up over the edge keeps what is inside the window', async () => {
  const shot = await hands.run('shot', { region: { x: 600, y: 450, w: 400, h: 300 } });
  assert.deepEqual([shot.originX, shot.originY, shot.perPixel * shot.width], [600, 450, 200]);
  assert.match(
    (await hands.run('shot', { region: { x: 900, y: 10, w: 50, h: 50 } })).error,
    /outside the window/,
  );
});
test('a whole picture says when nothing changed since the last one', async () => {
  assert.equal((await hands.run('shot')).isSame, undefined);
  assert.equal((await hands.run('shot')).isSame, true);
  mac.picture = () => 200;
  assert.equal((await hands.run('shot')).isSame, undefined);
});
