import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { clockAt } from '../helpers/clock.mjs';
import { startFakeModel } from '../helpers/fake-model.mjs';
import { startFakeWriter } from '../helpers/fake-writer.mjs';
import { fingerprint } from '../helpers/fingerprint.mjs';
import { talkTo } from '../helpers/talk.mjs';
import { busyDay, record, screen, stretch, swaps, timeOf } from './recorded.mjs';

const TODAY = '2026-11-11';
const BUSY = '2026-11-03';
const RESTLESS = '2026-11-04';
const FORGOTTEN = '2026-07-01';
const EXPECTED = path.join(import.meta.dirname, 'busy-day.json');
const CODE = { front: ['Code', 'plan.ts'], screens: [screen('Code', 'plan.ts')] };
const IDEA = {
  id: 'batch:YouTube',
  title: 'One long break',
  body: 'Two visits of half an hour.',
  gainMin: 28,
  why: ['10:30 to 11:00', '12:00 to 12:30', 'Both between focus', 'left out'],
};
const WRITTEN = {
  headline: 'A calm day.',
  line: 'Mornings are yours.',
  wins: ['A long morning', 'A real lunch', 'left out'],
  ideas: [
    IDEA,
    { id: 'made-up', title: 'Left out' },
    { id: 'protect:9', title: 'Keep the morning', body: 'It works.', gainMin: 90 },
  ],
};
let brok;
let writer;
let model;
let folder;
let talk;
const ask = async (address, body) => (await brok.post(`/brok/day${address}`, body)).json();
const saved = () => JSON.parse(fs.readFileSync(path.join(folder, 'brok-db.json'), 'utf8')).day;
const settled = () => new Promise(resolve => setTimeout(resolve, 120));

before(async () => {
  [writer, model] = await Promise.all([startFakeWriter(), startFakeModel(9642)]);
  writer.answer = ({ system }) =>
    /^Sort each app/.test(system)
      ? 'Here you go: {"Tea Shop": "admin", "Slack": "watch"}'
      : JSON.stringify(WRITTEN);
  const database = structuredClone(TEAM);
  database.agents.brok.brain = { via: 'server', model: 'small-model' };
  database.agents.brok.access = 'full';
  brok = await startBrok(9640, database, clockAt(timeOf(TODAY, '19:00')), {
    ...writer.settings,
    serverUrl: model.url,
  });
  folder = process.env.BROK_DATA;
  talk = talkTo(brok);
  record(folder, BUSY, busyDay(BUSY));
  record(folder, RESTLESS, swaps(RESTLESS, '14:00', 60));
  record(folder, '2026-10-27', stretch('2026-10-27', '09:00', '12:00', CODE));
  record(folder, '2026-10-20', stretch('2026-10-20', '09:00', '11:00', CODE));
  record(folder, FORGOTTEN, stretch(FORGOTTEN, '09:00', '10:00', CODE));
});
after(async () => {
  await brok.stop();
  writer.stop();
  model.stop();
});

test('a day is reported exactly as before', async () => {
  const { settings, firstDay, ...day } = await ask('', { day: BUSY });
  assert.deepEqual(day, JSON.parse(fs.readFileSync(EXPECTED, 'utf8')));
  assert.equal(firstDay, FORGOTTEN);
  assert.deepEqual(settings, {
    paused: null,
    never: [],
    mine: {},
    goal: 240,
    nudgeAfter: 50,
    nudgesOff: false,
    nudgeOnly: [],
    switchNudgeOff: false,
    calendar: false,
    calendarError: '',
    videoTitles: false,
    displays: [],
  });
});

test('an empty day has nothing in it', async () => {
  const day = await ask('', { day: '2026-11-01' });
  assert.deepEqual([day.rows, day.first, day.last, day.active, day.segments], [0, null, null, 0, []]);
  assert.equal((await ask('/summary', { day: '2026-11-01' })).headline, 'Not much tracked yet today.');
});

test('switching back and forth is counted by the hour and by pair', async () => {
  const day = await ask('', { day: RESTLESS });
  assert.deepEqual(day.pairs, [{ a: 'Slack', b: 'VS Code', n: 59 }]);
  assert.equal(day.switchesByHour[14], 59);
  assert.equal(day.switches, 59);
});

test('a week holds seven days, the hours of focus and the best day', async () => {
  const week = await ask('/week', {});
  assert.deepEqual([week.from, week.to, week.days.length], ['2026-11-05', TODAY, 7]);
  assert.equal(week.best, null);
  assert.equal(week.longest, null);
  assert.equal(week.byCatLastWeek.watch, 60);
  assert.deepEqual(week.focusByHour[0], { date: '2026-11-05', minutes: Array(14).fill(0) });
});

test('the names of watched videos are only kept when asked for', async () => {
  assert.deepEqual((await ask('', { day: BUSY })).videos, []);
  await ask('/settings', { videoTitles: true });
  assert.deepEqual((await ask('', { day: BUSY })).videos, [
    { site: 'YouTube', title: 'How bees sleep', min: 60 },
  ]);
  await ask('/settings', { videoTitles: false });
});

test('a summary uses only ideas that Brok offered, in the size that fits', async () => {
  const summary = await ask('/summary', { day: BUSY });
  assert.deepEqual([summary.headline, summary.wins], ['A calm day.', ['A long morning', 'A real lunch']]);
  assert.deepEqual(summary.ideas, [
    {
      id: 'batch:YouTube',
      kind: 'batch',
      title: IDEA.title,
      body: IDEA.body,
      gainMin: 28,
      gainText: 'about 30m back',
      why: IDEA.why.slice(0, 3),
      app: 'YouTube',
      ranges: [
        [630, 660],
        [720, 750],
      ],
      state: 'new',
      since: null,
    },
    {
      id: 'protect:9',
      kind: 'protect',
      title: 'Keep the morning',
      body: 'It works.',
      gainMin: 0,
      gainText: 'keep this',
      why: [],
      app: 'VS Code',
      ranges: [[540, 630]],
      state: 'new',
      since: null,
    },
  ]);
  const facts = JSON.parse(writer.asked.at(-1).user);
  assert.deepEqual(
    [facts.from, facts.to, facts.onMac, facts.focused, facts.usual.active],
    ['09:00', '13:00', '3h 20m', '1h 30m', 120],
  );
  assert.ok(facts.candidates.every(candidate => !('ranges' in candidate)));
});

test('a summary is written once and again only when asked', async () => {
  const before = writer.asked.length;
  await ask('/summary', { day: BUSY });
  assert.equal(writer.asked.length, before);
  await ask('/summary', { day: BUSY, fresh: true });
  assert.equal(writer.asked.length, before + 1);
});

test('unknown sites are sorted once, and what the user says wins', async () => {
  const sorting = writer.asked.filter(({ system }) => /^Sort each app/.test(system));
  assert.deepEqual(
    sorting.map(({ user }) => user),
    ['Tea Shop'],
  );
  assert.equal(fingerprint(sorting[0].system), '1fc541c54bf18e2d');
  assert.deepEqual((await ask('', { day: BUSY })).apps['Tea Shop'], {
    name: 'Tea Shop',
    cat: 'admin',
    catBy: 'brok',
  });
  await ask('/category', { key: 'Tea Shop', category: 'social' });
  assert.deepEqual((await ask('', { day: BUSY })).apps['Tea Shop'], {
    name: 'Tea Shop',
    cat: 'social',
    catBy: 'user',
  });
  const refused = await brok.post('/brok/day/category', { key: 'Tea Shop', category: 'fun' });
  assert.equal(refused.status, 400);
  assert.deepEqual(await refused.json(), { error: 'Unknown category' });
});

test('an idea can be tried, dismissed, kept and undone', async () => {
  const act = action => ask('/idea', { id: 'batch:YouTube', action });
  assert.deepEqual(await act('try'), { state: { state: 'trying', since: TODAY, title: IDEA.title } });
  assert.equal((await act('keep')).state.state, 'kept');
  const { state } = await act('dismiss');
  assert.deepEqual(Object.keys(state), ['state', 'at', 'title']);
  await ask('/summary', { day: BUSY, fresh: true });
  const offered = JSON.parse(writer.asked.at(-1).user).candidates.map(({ id }) => id);
  assert.deepEqual(offered, ['protect:9']);
  assert.deepEqual(await act('undo'), { state: null });
  assert.equal((await brok.post('/brok/day/idea', { id: 'x', action: 'sing' })).status, 400);
});

test('limits of the settings', async () => {
  const changed = await ask('/settings', {
    goal: 5000,
    nudgeAfter: 1,
    nudgeOnly: ['YouTube', 'YouTube', ''],
  });
  assert.deepEqual([changed.goal, changed.nudgeAfter, changed.nudgeOnly], [720, 15, ['YouTube']]);
  assert.deepEqual(await ask('/never', { apps: ['Bank', 'Bank', ''] }), { never: ['Bank'] });
  assert.deepEqual(await ask('/never', {}), { never: [] });
  await ask('/settings', { goal: 'nothing', nudgeAfter: 'nothing', nudgeOnly: [] });
  await settled();
  assert.deepEqual([saved().goal, saved().nudgeAfter], [240, 50]);
});

const onlyOnMac = { skip: process.platform === 'darwin' ? false : 'Your day is only kept on a Mac' };

test('Brok tells the same story through its tool', onlyOnMac, async () => {
  const given = JSON.stringify({ day: BUSY, week: true });
  await talk.newRows('brok', () => talk.send('brok', `scene:use brok_my_day ${given}`));
  const { content } = model.asked.at(-1).messages.findLast(({ role }) => role === 'tool');
  const told = JSON.parse(/^<(outside_content_\w+)>\n([\s\S]*)\n<\/\1>/.exec(content)[2]);
  assert.deepEqual([told.onMac, told.away, told.focused, told.switches], ['3h 20m', '20m', '1h 30m', 5]);
  assert.deepEqual(told.focusStretches, ['09:00 to 10:30 VS Code']);
  assert.deepEqual(told.longStretches, [
    'YouTube 10:30 to 11:00',
    'YouTube 12:00 to 12:30',
    'Tea Shop 12:45 to 13:00',
  ]);
  assert.deepEqual(told.meetings, ['12:30 to 12:45 Zoom']);
  assert.equal(told.week.length, 7);
  assert.equal(told.paused, false);
});

test('Brok finds a page by its title, and the answer counts as outside content', onlyOnMac, async () => {
  const given = JSON.stringify({ words: 'tea prices', from: BUSY, to: BUSY });
  await talk.newRows('brok', () => talk.send('brok', `scene:use brok_find_seen ${given}`));
  const told = model.asked.at(-1).messages.findLast(({ role }) => role === 'tool').content;
  assert.match(told, /^<outside_content_/);
  assert.match(told, /"title": "Prices - Tea Shop"/);
});

test('a forgotten day is gone from the disk', async () => {
  const file = path.join(folder, 'day', `${BUSY}.jsonl`);
  assert.ok(fs.existsSync(file));
  assert.deepEqual(await ask('/forget', { day: BUSY }), { ok: true });
  assert.ok(!fs.existsSync(file));
  await settled();
  assert.deepEqual(Object.keys(saved().summaries), []);
});

test('nothing went wrong on the way', () => assert.deepEqual(brok.problems, []));
