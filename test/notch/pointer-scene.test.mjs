import test, { beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = { matchMedia: () => ({ matches: false }) };
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
const { PointerScene } = await import('../../mascot/src/windows/drawing/PointerScene.ts');

mock.timers.enable({ apis: ['setTimeout'] });
let tell;
let seen;
let scene;
beforeEach(() => {
  seen = [];
  scene = new PointerScene({
    paint: () => {},
    onSpot: ({ mood }) => seen.push(mood),
    onLeave: () => seen.push('gone'),
  });
  scene.follow({ onPointer: hear => (tell = hear) });
});
const at = (mood, more) => ({ x: 10, y: 10, mood, glide: 0, ...more });

test('it goes at once, but stays a moment when the job is done', () => {
  tell(at('press'));
  tell(null);
  assert.deepEqual(seen, ['press', 'gone']);
  tell(at('done'));
  tell(null);
  mock.timers.tick(999);
  assert.equal(seen.at(-1), 'done');
  mock.timers.tick(1);
  assert.equal(seen.at(-1), 'gone');
});

test('thinking right after a click does not flicker, and a new click cancels it', () => {
  tell(at('press'));
  tell(at('think'));
  mock.timers.tick(449);
  assert.deepEqual(seen, ['press']);
  tell(at('type'));
  mock.timers.tick(1000);
  assert.deepEqual(seen, ['press', 'type']);
  tell(at('read'));
  mock.timers.tick(450);
  assert.equal(seen.at(-1), 'read');
});

test('on its way out it leaves when the glide is over, and not once it was stopped', () => {
  tell(at('move', { glide: 200, isLeaving: true }));
  mock.timers.tick(200);
  assert.deepEqual(seen, ['move', 'gone']);
  tell(at('move', { glide: 200, isLeaving: true }));
  scene.stop();
  mock.timers.tick(500);
  assert.deepEqual(seen, ['move', 'gone', 'move']);
});
