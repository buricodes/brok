import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { act, FAKE_CLAUDE, lastCard, saved, toolsOf } from '../helpers/bot-tools.mjs';
import { until } from '../helpers/talk.mjs';

const MB = 1024 ** 2;
const DAY = 864e5;
const TRASH = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-trash-'));
let brok;
let lead;
let nova;
const card = async type => (await lastCard(brok, 'brok', type)) ?? {};

function addPhoto(name, size, daysAgo) {
  const file = path.join(process.env.BROK_LIBRARY, name);
  fs.writeFileSync(file, Buffer.alloc(size * MB));
  const time = (Date.now() - daysAgo * DAY) / 1000;
  fs.utimesSync(file, time, time);
  return file;
}

before(async () => {
  brok = await startBrok(9860, TEAM, { BROK_CLAUDE: FAKE_CLAUDE, BROK_TRASH: TRASH });
  lead = await toolsOf(brok, 'brok');
  nova = await toolsOf(brok, 'nova');
});
after(async () => {
  await brok?.stop();
  fs.rmSync(TRASH, { recursive: true, force: true });
});

test('a plan fills in while the Bots work, and goes out once', async () => {
  await lead.call('show_team_work', {
    title: 'Dinner',
    limit: 400,
    currency: 'eur',
    button: { label: 'Send it', words: 'Send the invitations' },
    parts: [
      { bot: 'Nova', kind: 'place', job: 'Find a table' },
      { bot: 'brok', kind: 'sum', job: 'Add it up' },
    ],
  });
  const row = await card('team-card');
  assert.deepEqual(row.message.team.parts[0], {
    bot: 'nova',
    kind: 'place',
    job: 'Find a table',
    doing: '',
    isWorking: false,
    isDone: false,
  });
  assert.equal(row.message.team.currency, 'EUR');
  const press = () => act(brok, 'team-ask', { agentId: 'brok', id: row.id });
  assert.match((await press()).error, /Not everything is ready/);
  await nova.call('update_team_work', { doing: 'Asking', picture: 'javascript:alert(1)' });
  const [first] = (await card('team-card')).message.team.parts;
  assert.deepEqual([first.doing, first.isWorking, first.picture], ['Asking', true, undefined]);
  await nova.call('update_team_work', { title: 'Alta, 20:00', done: true });
  await lead.call('update_team_work', { amount: 340, done: true });
  assert.equal((await press()).error, undefined);
  assert.match((await press()).error, /already pressed/);
  assert.match(await nova.call('update_team_work', { doing: 'Again' }), /no part in an open plan/);
});

test('a plan needs Bots that exist', async () => {
  const parts = [
    { bot: 'Nobody', job: 'a' },
    { bot: 'Nova', job: 'b' },
  ];
  assert.match(await lead.call('show_team_work', { parts }), /No Bot called Nobody/);
  assert.match(await lead.call('show_team_work', { parts: parts.slice(1) }), /2 to 4 parts/);
});

test('only the chosen photos of Brok go, and to the Trash', async () => {
  const [old, middle, fresh] = [
    addPhoto('old.jpg', 5, 90),
    addPhoto('middle.jpg', 4, 40),
    addPhoto('fresh.jpg', 3, 1),
  ];
  addPhoto('small.jpg', 1, 200);
  await lead.call('show_space', {});
  const row = await card('space-card');
  assert.deepEqual(
    row.message.space.files.map(({ file }) => file),
    [old, middle, fresh],
  );
  const clear = count => act(brok, 'space-clear', { agentId: 'brok', id: row.id, count });
  assert.ok((await clear(0)).error);
  fs.appendFileSync(middle, 'changed since');
  assert.equal((await clear(2)).error, undefined);
  assert.deepEqual(fs.readdirSync(TRASH), ['old.jpg']);
  assert.deepEqual([fs.existsSync(middle), fs.existsSync(fresh)], [true, true]);
  assert.deepEqual((await card('space-card')).message.space.moved, { files: [old], size: 5 * MB });
  assert.match((await clear(1)).error, /already in the Trash/);
});

test('nothing outside the folders of Brok can go', async () => {
  const outside = path.join(process.env.HOME, 'Pictures');
  fs.mkdirSync(outside);
  fs.writeFileSync(path.join(outside, 'wedding.mov'), Buffer.alloc(9 * MB));
  fs.symlinkSync(outside, path.join(process.env.BROK_LIBRARY, 'clips'));
  const index = [{ file: 'clips/wedding.mov' }];
  fs.writeFileSync(path.join(process.env.BROK_LIBRARY, 'index.json'), JSON.stringify(index));
  await lead.call('show_space', {});
  const { files } = (await card('space-card')).message.space;
  assert.ok(files.length > 0 && !files.some(({ file }) => file.includes('wedding')));
});

test('a text keeps its lines, and one that is too long is refused', async () => {
  const parts = [
    { bot: 'Nova', kind: 'words', job: 'Write' },
    { bot: 'Brok', kind: 'other', job: 'Look' },
  ];
  await lead.call('show_team_work', { title: 'Letter', parts });
  assert.match(await nova.call('update_team_work', { words: 'x'.repeat(1501) }), /at most 1500/);
  await nova.call('update_team_work', { words: 'Hi,\n\nsee you' });
  assert.equal((await card('team-card')).message.team.parts[0].words, 'Hi,\n\nsee you');
});

test('the length of the news is kept for next time', async () => {
  const items = [{ headline: ' The strike  is off ', more: ['Trains run.', '', 'More.', 'Too much.'] }, {}];
  await lead.call('show_news', { items });
  const row = await card('news-card');
  assert.deepEqual(row.message.news, {
    items: [{ headline: 'The strike is off', more: ['Trains run.', 'More.'] }],
    level: 2,
    learnt: [],
    isSettled: false,
  });
  const keep = level => act(brok, 'news-length', { agentId: 'brok', id: row.id, level });
  assert.ok((await keep(9)).error);
  await keep(1);
  await until(() => saved().agents.brok.newsLength === 1, 'the length is kept');
  assert.equal(saved().agents.brok.learnt[0].words, 'News: short');
  await lead.call('show_news', { items });
  const { level, isSettled } = (await card('news-card')).message.news;
  assert.deepEqual([level, isSettled], [1, true]);
});
