import test from 'node:test';
import assert from 'node:assert/strict';
import { useSandbox } from '../helpers/sandbox.mjs';
import { record, screen, stretch } from './recorded.mjs';

const TUESDAY = '2026-11-03';
const WEDNESDAY = '2026-11-04';
const LAST_YEAR_TITLE = 'Budget 2025 - Google Sheets - Google Chrome';
const chrome = title => ({ front: ['Google Chrome', title], screens: [screen('Google Chrome', title)] });

const sandbox = useSandbox({ BROK_NOTCH_URL: 'http://127.0.0.1:1' });
sandbox.writeDatabase({
  agents: { brok: { id: 'brok', name: 'Brok', kind: 1 }, nova: { id: 'nova', name: 'Nova', kind: 1 } },
  settings: { mainAgentId: 'brok' },
});
record(sandbox.folder, TUESDAY, [
  ...stretch(TUESDAY, '14:00', '14:20', chrome('Honey bee – Wikipedia - Google Chrome')),
  ...stretch(TUESDAY, '14:20', '14:30', chrome('(3) How bees sleep - YouTube - Google Chrome')),
  ...stretch(TUESDAY, '14:30', '14:40', chrome('My bee account - Tea Bank - Google Chrome')),
  ...stretch(TUESDAY, '14:40', '14:50', { front: ['Private', ''] }),
  ...stretch(TUESDAY, '14:50', '15:00', { ...chrome('Bee left open - Notes'), idle: 600 }),
  ...stretch(TUESDAY, '15:00', '15:10', { paused: true }),
]);
record(sandbox.folder, WEDNESDAY, [
  ...stretch(WEDNESDAY, '09:00', '09:10', chrome('(2) Honey bee – Wikipedia - Google Chrome')),
  ...stretch(WEDNESDAY, '10:00', '10:05', chrome(LAST_YEAR_TITLE)),
  ...stretch(WEDNESDAY, '11:00', '11:05', { front: ['Preview', 'Café menü.pdf'] }),
  ...stretch(WEDNESDAY, '12:00', '12:05', { front: ['Preview', '蜜蜂指南.pdf'] }),
]);

const { TOOLS, setSettings } = await import('../../backend/src/modules/day/index.ts');
const { setNever } = await import('../../backend/src/modules/day/settings.ts');
const tool = TOOLS.find(({ name }) => name === 'find_seen');
const find = async asked => JSON.parse(await tool.run('brok', asked));
const titles = ({ found }) => found.map(({ title }) => title);

test('a page seen on two days is one answer, with both times', async () => {
  const { found } = await find({ words: 'honey bees wikipedia bee' });
  assert.deepEqual(found[0], {
    title: 'Honey bee – Wikipedia',
    site: 'Wikipedia',
    lastSeen: 'Wednesday 4 November at 09:09',
    firstSeen: 'Tuesday 3 November at 14:00',
    inFront: '30m',
  });
});

test('a day and a site narrow it down', async () => {
  const { found, searchedFrom, searchedTo } = await find({
    site: 'wikipedia',
    from: TUESDAY,
    to: TUESDAY,
  });
  assert.deepEqual(titles({ found }), ['Honey bee – Wikipedia']);
  assert.equal(found[0].inFront, '20m');
  assert.deepEqual([searchedFrom, searchedTo], [TUESDAY, TUESDAY]);
});

test('accents, capitals and other scripts do not get in the way', async () => {
  assert.deepEqual(titles(await find({ words: 'CAFE menu' })), ['Café menü.pdf']);
  assert.deepEqual(titles(await find({ words: '蜜蜂' })), ['蜜蜂指南.pdf']);
  assert.deepEqual(titles(await find({ words: 'udget' })), []);
});

test('windows left open while away, and hidden ones, are never told', async () => {
  const all = titles(await find({ from: TUESDAY }));
  assert.ok(!all.some(title => /left open/.test(title)));
  assert.ok(!all.includes(''));
  assert.deepEqual((await find({ site: 'Private' })).found, []);
});

test('video names stay out until the user wants them remembered', async () => {
  const before = await find({ words: 'sleep' });
  assert.deepEqual(before.found, []);
  assert.match(before.videosLeftOut, /Remember what you watched/);
  setSettings({ videoTitles: true });
  assert.deepEqual(titles(await find({ words: 'sleep' })), ['How bees sleep - YouTube']);
  setSettings({ videoTitles: false });
});

test('a site the user hides later is hidden for the days before too', async () => {
  assert.equal((await find({ words: 'account' })).found.length, 1);
  setNever(['Tea Bank']);
  assert.deepEqual((await find({ words: 'account' })).found, []);
  setNever([]);
});

test('only Brok may look, and a question needs something to look for', async () => {
  assert.match(await tool.run('nova', { words: 'bee' }), /^Only Brok/);
  await assert.rejects(find({}), /Give some words/);
  await assert.rejects(find({ from: '../keep' }), /Write days as/);
});
