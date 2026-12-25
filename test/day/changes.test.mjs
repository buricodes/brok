import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { clockAt } from '../helpers/clock.mjs';
import { startFakeWriter } from '../helpers/fake-writer.mjs';
import { fingerprint, wordsOf } from '../helpers/fingerprint.mjs';
import { record, stretch, swaps, timeOf } from './recorded.mjs';

const TODAY = '2026-11-11';
const CODE = { front: ['Code', 'plan.ts'], screens: [] };
const VIDEO = { front: ['YouTube', ''], screens: [] };
const TRIED = 'batch:YouTube';
const SINCE = '2026-11-06';
let brok;
let writer;
const ask = async (address, body = {}) => (await brok.post(`/brok/day${address}`, body)).json();

function dayWith(day, workUntil, films) {
  const watched = Array.from({ length: films }, (_, n) =>
    stretch(day, `${14 + n}:00`, `${14 + n}:30`, VIDEO),
  );
  return [...stretch(day, '09:00', workUntil, CODE), ...watched.flat()];
}

before(async () => {
  writer = await startFakeWriter();
  writer.answer = () => 'no answer that can be read';
  const database = structuredClone(TEAM);
  database.day = {
    paused: true,
    ideas: { [TRIED]: { state: 'trying', since: SINCE, title: 'One long break' } },
  };
  brok = await startBrok(9400, database, clockAt(timeOf(TODAY, '16:00')), writer.settings);
  const folder = process.env.BROK_DATA;
  record(folder, '2026-10-28', dayWith('2026-10-28', '11:00', 1));
  record(folder, '2026-11-04', dayWith('2026-11-04', '10:00', 3));
  record(folder, '2026-11-05', dayWith('2026-11-05', '10:30', 3));
  record(folder, '2026-11-06', dayWith('2026-11-06', '11:00', 1));
  record(folder, '2026-11-07', dayWith('2026-11-07', '09:20', 0));
  record(folder, '2026-11-09', dayWith('2026-11-09', '12:00', 2));
  record(folder, TODAY, [...dayWith(TODAY, '10:15', 0), ...swaps(TODAY, '11:00', 60)]);
});
after(async () => {
  await brok.stop();
  writer.stop();
  assert.deepEqual(brok.problems, []);
});

test('a pause without an end from an older Brok is still a pause', async () => {
  const { settings } = await ask('', {});
  assert.deepEqual(settings.paused, { until: null });
  assert.deepEqual((await ask('/pause', {})).paused, null);
});

test('an idea that was tried for three days shows the days before and after', async () => {
  const { ideas, beforeAfter, headline, wins } = await ask('/summary', { day: '2026-11-09' });
  assert.deepEqual([ideas, headline, wins], [[], '', []]);
  assert.deepEqual(beforeAfter, {
    ideaId: TRIED,
    title: 'One long break',
    since: SINCE,
    days: 2,
    rows: [
      { label: 'Average focus stretch', sub: 'Building and Learning', before: 75, after: 150, unit: 'min' },
      { label: 'Switches a day', sub: 'Every app', before: 1, after: 1, unit: 'count' },
      { label: 'Time in YouTube', sub: 'A day', before: 90, after: 45, unit: 'min' },
    ],
  });
});

test('today is held against the same weekday before', async () => {
  const today = await ask('');
  assert.deepEqual(today.usual, {
    days: 2,
    active: 150,
    focus: 60,
    switches: 1,
    byCat: { build: 60, watch: 30, learn: 0, admin: 0, talk: 0, social: 0, other: 0, away: 0 },
  });
  assert.equal(Math.floor(today.now), 960);
});

test('swapping between two apps becomes something Brok may suggest', async () => {
  await ask('/summary', {});
  const { candidates, usual } = JSON.parse(writer.asked.at(-1).user);
  assert.deepEqual(candidates, [
    {
      id: 'checkin:Slack+VS Code',
      kind: 'checkin',
      apps: ['Slack', 'VS Code'],
      swaps: 59,
      busiestHours: ['11:00', '00:00'],
    },
    {
      id: 'protect:9',
      kind: 'protect',
      from: '09:00',
      to: '10:15',
      minutes: 75,
      on: 'VS Code',
    },
  ]);
  assert.equal(usual.active, 150);
});

test('the week knows its best day and its longest stretch', async () => {
  const week = await ask('/week');
  assert.deepEqual(week.best, { date: '2026-11-09', focus: 180 });
  assert.deepEqual(week.longest, {
    date: '2026-11-09',
    start: 540,
    end: 720.3,
    main: 'VS Code',
    apps: { 'VS Code': 180.3 },
  });
  assert.deepEqual(week.focusByHour[4].minutes, [0, 0, 60, 60, 60, ...Array(9).fill(0)]);
  assert.deepEqual(week.byCatLastWeek, { build: 60, watch: 90 });
});

test('the words Brok and the model read stay the same', async () => {
  const { TOOLS } = await import('../../backend/src/modules/day/index.ts');
  assert.deepEqual(wordsOf(TOOLS), { my_day: 'a2291f2f1c3dbe1b' });
  const summary = writer.asked.find(({ system }) => system.startsWith('You look at how'));
  assert.equal(fingerprint(summary.system), 'c3123c96eeaa9a29');
});

test('only a real date names a day, so nothing outside the folder is read or deleted', async () => {
  const outside = path.join(process.env.BROK_DATA, 'keep.jsonl');
  fs.writeFileSync(outside, '{}\n');
  for (const address of ['', '/forget', '/summary']) {
    const { error } = await ask(address, { day: '../keep' });
    assert.match(error, /^That is not a day/);
  }
  assert.ok(fs.existsSync(outside));
});
