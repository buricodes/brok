import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chatRow, useSandbox } from '../helpers/sandbox.mjs';

const DOT = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const TOKEN = '0123456789abcdef';
const sandbox = useSandbox();
const LIBRARY = process.env.BROK_LIBRARY;
const MADE = path.join(process.env.HOME, 'Brok/generated');
const put = (file, content = 'x') => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
};
const sentRow = chatRow('row1', {
  kind: 'send-message',
  timestampMs: 5000,
  message: { type: 'attachment', name: 'offer.pdf', url: `http://127.0.0.1/files/sent-${TOKEN}/offer.pdf` },
});
const filmRow = chatRow('row2', {
  kind: 'send-message',
  message: { type: 'film-card', film: { status: 'ready', file: path.join(LIBRARY, 'films/Shop.mp4') } },
});
sandbox.writeDatabase({
  agents: {
    brok: { id: 'brok', name: 'Brok', kind: 1 },
    iris: { id: 'iris', name: 'Iris', kind: 1, purpose: 'Collects pictures and clips' },
    nova: { id: 'nova', name: 'Nova', kind: 1 },
    room: { id: 'room', name: 'Room', kind: 2 },
  },
  settings: { mainAgentId: 'brok' },
  transcripts: { nova: [sentRow, filmRow], removed: [sentRow] },
  pages: {
    pg_1: {
      id: 'pg_1',
      agentId: 'nova',
      title: 'Tea page',
      createdAt: 1,
      v: 1,
      at: 9e12,
      versions: [],
      sources: [],
    },
  },
});
const { db } = await import('../../backend/src/lib/store.ts');
const { OPS, of } = await import('../../backend/src/modules/library/index.ts');
const load = async () => (await OPS.library({ fresh: true })).items;
const named = (items, name) => items.find(item => item.name === name);

before(() => {
  put(path.join(LIBRARY, 'clips/cat.mp4'), 'cat');
  put(path.join(LIBRARY, 'films/Shop.mp4'), 'shop film');
  put(path.join(LIBRARY, 'notes/_old/weekly_plan.md'), 'Water the PLÄNTS <b>daily</b>');
  put(path.join(LIBRARY, 'README.md'), 'about');
  put(path.join(LIBRARY, 'node_modules/a.png'));
  put(path.join(LIBRARY, '.hidden.png'));
  put(path.join(LIBRARY, 'empty.png'), '');
  put(path.join(LIBRARY, 'program.exe'));
  put(path.join(MADE, 'img_1.png'), DOT);
  put(path.join(sandbox.folder, 'bots/nova/drafts/prices.csv'), 'tea,3');
  put(path.join(sandbox.folder, 'bots/nova/copy/cat.mp4'), 'cat');
  put(path.join(sandbox.folder, 'uploads/sent', TOKEN, 'offer.pdf'), 'offer');
  put(
    path.join(LIBRARY, 'index.json'),
    JSON.stringify([
      {
        file: 'clips/cat.mp4',
        collected: '2026-01-02',
        handle: '@cats',
        duration_s: '12',
        emotion: 'smug, happy',
        topics: 'general, launch day',
        people: ['Unknown man', 'Ada Lovelace (as herself)'],
        scene: 'On a Sofa',
      },
      { file: '../outside.mp4' },
      { file: 'clips/missing.mp4' },
      null,
    ]),
  );
});

test('everything worth keeping is on one shelf, newest first, without doubles', async () => {
  const items = await load();
  assert.deepEqual(items.map(item => item.name).sort(), [
    'Shop.mp4',
    'Tea page',
    'cat.mp4',
    'img_1.png',
    'offer.pdf',
    'prices.csv',
    'weekly_plan.md',
  ]);
  const times = items.map(item => item.at);
  assert.deepEqual(
    times,
    [...times].sort((a, b) => b - a),
  );
  assert.ok(items.every(item => !('words' in item)));
});

test('a clip from the index has its story and its groups', async () => {
  const file = path.join(LIBRARY, 'clips/cat.mp4');
  const clip = named(await load(), 'cat.mp4');
  assert.deepEqual(clip, {
    id: file,
    file,
    kind: 'video',
    title: 'Cat',
    name: 'cat.mp4',
    bot: 'iris',
    from: '@cats',
    at: Date.parse('2026-01-02'),
    v: clip.v,
    size: 3,
    len: 12,
    dir: 'Clips',
    g: { feel: 'Smug', topic: 'Launches', person: 'Ada Lovelace' },
  });
});

test('every file knows its Bot and its folder', async () => {
  const items = await load();
  const about = name => {
    const { bot, dir, aside, title, kind } = named(items, name);
    return { bot, dir, aside, title, kind };
  };
  assert.deepEqual(about('Shop.mp4'), {
    bot: 'nova',
    dir: 'Films',
    aside: undefined,
    title: 'Shop',
    kind: 'video',
  });
  assert.deepEqual(about('weekly_plan.md'), {
    bot: 'iris',
    dir: 'Notes',
    aside: true,
    title: 'Weekly plan',
    kind: 'doc',
  });
  assert.deepEqual(about('img_1.png'), {
    bot: '',
    dir: 'Made for you',
    aside: undefined,
    title: 'Img 1',
    kind: 'picture',
  });
  assert.deepEqual(about('prices.csv'), {
    bot: 'nova',
    dir: 'Drafts',
    aside: undefined,
    title: 'Prices',
    kind: 'table',
  });
  assert.deepEqual(about('offer.pdf'), {
    bot: 'nova',
    dir: 'Sent in chats',
    aside: undefined,
    title: 'Offer',
    kind: 'doc',
  });
  assert.equal(named(items, 'offer.pdf').at, 5000);
});

test('a page is on the shelf too', async () => {
  assert.deepEqual(named(await load(), 'Tea page'), {
    id: 'page:pg_1',
    page: 'pg_1',
    kind: 'page',
    title: 'Tea page',
    name: 'Tea page',
    bot: 'nova',
    from: '',
    at: 9e12,
    v: 0,
    size: 0,
    len: 0,
  });
});

test('words are found in names, stories, Bots and inside text files', async () => {
  const items = await load();
  const find = async q =>
    (await OPS['library-find']({ q })).ids.map(id => items.find(item => item.id === id).name);
  assert.deepEqual(await find('sofa CAT'), ['cat.mp4']);
  assert.deepEqual(await find('plants daily'), ['weekly_plan.md']);
  assert.deepEqual(await find('nova prices'), ['prices.csv']);
  assert.deepEqual(await find('nothing like it'), []);
  assert.equal((await find('')).length, 7);
});

test('pins are kept, newest first', () => {
  assert.deepEqual(OPS['library-pin']({ id: 'a', on: true }), { pins: ['a'] });
  assert.deepEqual(OPS['library-pin']({ id: 'b', on: true }), { pins: ['b', 'a'] });
  assert.deepEqual(OPS['library-pin']({ id: 'a', on: true }), { pins: ['a', 'b'] });
  assert.deepEqual(OPS['library-pin']({ id: 'a' }), { pins: ['b'] });
  assert.deepEqual(db.settings.libraryPins, ['b']);
  assert.throws(() => OPS['library-pin']({}), /Nothing to pin/);
});

test('the shelf is read again only after a few seconds, or when asked', async () => {
  const before = (await load()).length;
  const file = put(path.join(LIBRARY, 'late.png'), 'late');
  assert.equal((await OPS.library({})).items.length, before);
  assert.equal((await load()).length, before + 1);
  fs.rmSync(file);
});

const onMac = process.platform === 'darwin' ? false : 'Pictures of files are made with tools of the Mac here';
test('a picture of a file is made once and kept', { skip: onMac }, async () => {
  const notes = put(path.join(LIBRARY, 'look.md'), '---\na: 1\n---\n# Tea <b>\n- milk\n\nplain **text**');
  const [first, second] = await Promise.all([of(notes), of(notes)]);
  assert.equal(first, second);
  assert.match(first, /looks\/[0-9a-f]{40}\.jpg$/);
  assert.equal(fs.readFileSync(first).readUInt16BE(0), 0xffd8);
  assert.equal(await of(notes), first);
  assert.ok(fs.existsSync(await of(put(path.join(LIBRARY, 'dot.png'), DOT))));
  assert.equal(await of(put(path.join(LIBRARY, 'blank.txt'), '---\n')), null);
});
