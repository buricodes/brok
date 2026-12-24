import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const itemFromDrop = require('../../mascot/send/dropped.cjs');
const createDragWatch = require('../../mascot/send/drag.cjs');
const createUnder = require('../../mascot/send/under.cjs');

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const SHOP = 'https://bakery.example/loaf.jpg';

test('a picture dragged from a web page is a picture, not a link', () => {
  const item = itemFromDrop({ html: `<img alt="Loaf" src="${SHOP}?a=1&amp;b=2">`, link: SHOP });
  assert.deepEqual(item, { kind: 'picture', name: 'Loaf', pictureUrl: `${SHOP}?a=1&b=2`, shot: '' });
});

test('a link keeps its words', () => {
  const link = 'https://bakery.example/prices';
  const item = itemFromDrop({ html: `<a href="${link}">What people <b>pay</b></a>`, link, text: link });
  assert.deepEqual(item, { kind: 'link', url: link, name: 'What people pay' });
});

test('text with a picture in it stays text', () => {
  const html = `<p>Some words</p><img src="${SHOP}">`;
  assert.deepEqual(itemFromDrop({ html, text: 'Some words' }), { kind: 'text', text: 'Some words' });
});

test('files keep their real place, and loose ones are written down', () => {
  assert.deepEqual(itemFromDrop({ paths: ['/a/b.pdf'], text: 'b.pdf' }), {
    kind: 'files',
    paths: ['/a/b.pdf'],
  });
  const { paths } = itemFromDrop({ files: [{ name: '../../note.txt', bytes: Buffer.from('hello') }] });
  assert.match(paths[0], /brok-drop-[^/]+\/note\.txt$/);
  assert.equal(fs.readFileSync(paths[0], 'utf8'), 'hello');
});

test('nothing useful is nothing', () => assert.equal(itemFromDrop({ text: '  ' }), null));

function dragging({ enabled = true, blocked = false } = {}) {
  const mac = { down: false, count: 5, useful: true, x: 700, y: 500 };
  const seen = [];
  const watch = createDragWatch({
    kit: () => ({ ...mac }),
    screen: { getCursorScreenPoint: () => ({ x: mac.x, y: mac.y }) },
    display: () => ({ bounds: { x: 0, y: 0, width: 1400, height: 900 } }),
    enabled: () => enabled,
    blocked: () => blocked,
    started: () => seen.push('started'),
    near: () => seen.push('near'),
    away: () => seen.push('away'),
  });
  const move = async change => {
    Object.assign(mac, change);
    await pause(200);
  };
  return { seen, move, watch };
}

test('the notch opens only for a real drag that comes close', async t => {
  const { seen, move, watch } = dragging();
  t.after(watch.stop);
  await move({});
  await move({ down: true, y: 20 });
  assert.deepEqual(seen, [], 'a click near the notch is not a drag');
  await move({ count: 6, y: 500 });
  assert.deepEqual(seen, ['started']);
  await move({ y: 60 });
  await move({ y: 200 });
  assert.deepEqual(seen, ['started', 'near'], 'it stays open while the pointer is on it');
  await move({ y: 500 });
  assert.deepEqual(seen, ['started', 'near', 'away']);
});

test('letting go closes it, and the next click does not open it again', async t => {
  const { seen, move, watch } = dragging();
  t.after(watch.stop);
  await move({});
  await move({ down: true, count: 6, y: 20 });
  await move({ down: false });
  await pause(800);
  await move({ down: true });
  assert.deepEqual(seen, ['started', 'near', 'away']);
});

test('switched off, or dragged out of a password app, nothing happens', async t => {
  for (const setting of [{ enabled: false }, { blocked: true }]) {
    const { seen, move, watch } = dragging(setting);
    t.after(watch.stop);
    await move({});
    await move({ down: true, count: 6, y: 20 });
    assert.deepEqual(seen, []);
  }
});

const BRAVE = { pid: 2, name: 'Brave', bundleId: 'com.brave.Browser' };
const FRAME = { x: 10, y: 10, w: 300, h: 200 };
const PAGE = { url: 'https://bakery.example/', title: 'Bakery' };
const under = (answers, calls = []) =>
  createUnder({
    kitLater: async (op, given) => {
      calls.push(given.wake ? `${op} wake` : op);
      return answers.length > 1 ? answers.shift() : answers[0];
    },
    takePicture: async () => '/tmp/shot.png',
    isBrowser: id => id === BRAVE.bundleId,
  });

test('a sleeping browser is woken once and then left as it was', async () => {
  const calls = [];
  const found = await under([{ pid: 2 }, { pid: 2, page: PAGE }, {}], calls).find({ x: 1, y: 1 }, BRAVE);
  assert.deepEqual(found.page, PAGE);
  assert.deepEqual(calls, ['under', 'under wake', 'release']);
});

test('it takes the closest thing: picture, then link, then the page', async () => {
  const { itemFrom } = under([{}]);
  const link = { url: 'https://bakery.example/buns', name: 'Buns' };
  const picture = { url: SHOP, name: 'Loaf', frame: FRAME };
  const kindOf = async found => (await itemFrom({ page: PAGE, ...found }, BRAVE, '')).kind;
  assert.equal(await kindOf({ picture, link }), 'picture');
  assert.equal(await kindOf({ picture: { ...picture, frame: { ...FRAME, w: 16 } }, link }), 'link');
  assert.equal((await itemFrom({ page: PAGE }, BRAVE, '')).url, PAGE.url);
  assert.equal(await itemFrom({ secure: true, page: PAGE }, BRAVE, ''), null);
});
