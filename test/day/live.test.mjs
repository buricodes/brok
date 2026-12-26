import test, { after, before, beforeEach, afterEach, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok } from '../helpers/brok.mjs';
import { clockAt } from '../helpers/clock.mjs';
import { startFakeNotch } from '../helpers/fake-notch-app.mjs';
import { startFakeWriter } from '../helpers/fake-writer.mjs';
import { until } from '../helpers/talk.mjs';
import { record, screen, stretch, timeOf } from './recorded.mjs';

const TODAY = '2026-11-11';
const AFTERNOON = timeOf(TODAY, '15:00');
const HOUR_MS = 3600_000;
const CODE = { app: 'Code', title: 'plan.ts' };
const VIDEO = { app: 'YouTube', title: '' };
let brok;
const ask = async (address, body = {}) => (await brok.post(`/brok/day${address}`, body)).json();
const notch = async () => (await (await brok.get('/brok/notch')).json()).day;
const seen = (t, front, more = {}) => ({ t, idle: 0, front, screens: [], ...more });
const every15Seconds = (from, minutes, frontAt) =>
  Array.from({ length: minutes * 4 + 1 }, (_, n) => seen(from + n * 15_000, frontAt(n)));
const send = samples => ask('/samples', { samples });
const rowsOf = day =>
  fs
    .readFileSync(path.join(process.env.BROK_DATA, 'day', `${day}.jsonl`), 'utf8')
    .trim()
    .split('\n')
    .map(line => JSON.parse(line));
const saved = () => JSON.parse(fs.readFileSync(path.join(process.env.BROK_DATA, 'brok-db.json'), 'utf8')).day;

describe('an afternoon', () => {
  beforeEach(async () => (brok = await startBrok(9643, undefined, clockAt(AFTERNOON))));
  afterEach(async () => {
    await brok.stop();
    assert.deepEqual(brok.problems, []);
  });

  test('samples are stored in their own format and private things never are', async () => {
    await ask('/never', { apps: ['Bank'] });
    const desk = { name: 'Desk', builtIn: true, main: true, w: 1512, h: 982 };
    const windows = [
      { ...CODE, share: 0.7, front: true },
      { app: 'Safari', title: 'Private Browsing', share: 0.2 },
      { app: 'Bank', title: 'Balance', share: 0.1 },
      { app: 'Notes', title: 'the fourth is left out', share: 0.1 },
    ];
    const samples = [
      seen(AFTERNOON, CODE, { idle: 3.6, screens: [{ ...desk, windows }] }),
      seen(AFTERNOON + 1000, { app: 'Bank', title: 'Balance' }, { screens: [{ display: 1, windows: [] }] }),
      seen(AFTERNOON + 2000, { app: 'Notes', title: 'hidden', secret: true }, { locked: true }),
      seen(AFTERNOON + 3000, null),
      seen(AFTERNOON - 4 * 24 * HOUR_MS, CODE),
      seen('nonsense', CODE),
    ];
    assert.deepEqual(await send(samples), { added: 4 });
    assert.deepEqual(await send('nonsense'), { added: 0 });
    const kept = [
      ['Code', 'plan.ts', 0.7, 1],
      ['Private', '', 0.2, 0],
      ['Private', '', 0.1, 0],
    ];
    assert.deepEqual(rowsOf(TODAY), [
      { t: AFTERNOON, i: 4, l: 0, f: ['Code', 'plan.ts'], s: [['Desk', kept]] },
      { t: AFTERNOON + 1000, i: 0, l: 0, f: ['Private', ''], s: [['Display 2', []]] },
      { t: AFTERNOON + 2000, i: 0, l: 1, f: ['Notes', ''], s: [] },
      { t: AFTERNOON + 3000, i: 0, l: 0, f: null, s: [] },
    ]);
    assert.deepEqual((await ask('')).settings.displays, [{ ...desk, seen: AFTERNOON }]);
  });

  test('a day starts at four in the morning', async () => {
    const night = timeOf(TODAY, '03:59');
    await send([seen(night, CODE), seen(night + 60_000, CODE)]);
    assert.equal(rowsOf('2026-11-10').length, 1);
    assert.equal(rowsOf(TODAY).length, 1);
  });

  test('while paused only the time is kept', async () => {
    const { paused } = await ask('/pause', { paused: 'hour' });
    assert.ok(paused.until - AFTERNOON - HOUR_MS < 60_000);
    await send([seen(AFTERNOON, CODE)]);
    assert.deepEqual(rowsOf(TODAY), [{ t: AFTERNOON, p: 1 }]);
    assert.deepEqual((await notch()).paused, paused);
    assert.deepEqual((await ask('/pause', { paused: 'tomorrow' })).paused, {
      until: timeOf('2026-11-12', '04:00'),
    });
    assert.deepEqual((await ask('/pause', { paused: true })).paused, { until: null });
    assert.deepEqual((await ask('/pause', {})).paused, null);
  });

  test('days older than ninety days are deleted, others stay', async () => {
    const folder = process.env.BROK_DATA;
    record(folder, '2026-08-12', []);
    record(folder, '2026-08-13', []);
    await send([seen(AFTERNOON, CODE)]);
    const names = fs.readdirSync(path.join(folder, 'day'));
    assert.deepEqual(names.sort(), ['2026-08-13.jsonl', `${TODAY}.jsonl`]);
  });

  test('a long video brings one kind question, which can be put off', async () => {
    await send(every15Seconds(AFTERNOON - 51 * 60_000, 51, () => VIDEO));
    const { nudge } = await notch();
    assert.deepEqual(
      [nudge.kind, nudge.app, nudge.after, nudge.title],
      ['watch', 'YouTube', 50, 'You have been on YouTube for 50m.'],
    );
    assert.deepEqual(nudge.actions, [
      { label: 'Check in at 15:19', do: 'snooze', min: 20 },
      { label: 'Leave me to it', do: 'quiet_today' },
    ]);
    assert.deepEqual(await ask('/nudge', { id: 'other', action: 'snooze' }), { ok: false });
    assert.deepEqual(await ask('/nudge', { id: nudge.id, action: 'quiet_today' }), { ok: true });
    await until(() => saved()?.nudge === null, 'the answer is stored');
    assert.equal(new Date(saved().quiet.YouTube).getHours(), 23);
  });

  test('a question can wait twenty minutes', async () => {
    await send(every15Seconds(AFTERNOON - 51 * 60_000, 51, () => VIDEO));
    const { nudge } = await notch();
    assert.deepEqual(await ask('/nudge', { id: nudge.id, action: 'snooze' }), { ok: true });
    await until(() => saved()?.nudge === null, 'the answer is stored');
    assert.equal(Math.round((saved().quiet.YouTube - AFTERNOON) / 60_000), 20);
  });

  test('only the chosen sites bring a question', async () => {
    await ask('/settings', { nudgeOnly: ['Netflix'] });
    await send(every15Seconds(AFTERNOON - 51 * 60_000, 51, () => VIDEO));
    assert.equal((await notch()).nudge, null);
  });

  test('switching all the time brings an offer to pick one thing', async () => {
    await send(every15Seconds(AFTERNOON - 12 * 60_000, 12, n => (n % 2 ? CODE : { app: 'Slack' })));
    const { nudge } = await notch();
    assert.equal(nudge.kind, 'switch');
    assert.equal(nudge.title, 'Lots of back and forth: 40 switches in 15 minutes.');
    assert.deepEqual(
      nudge.actions.map(action => action.do),
      ['focus', 'quiet_today'],
    );
  });

  test('a long stretch of focus is praised when it ends', async () => {
    const from = AFTERNOON - 95 * 60_000;
    await send(every15Seconds(from, 95, n => (n > 91 * 4 ? { app: 'Finder' } : CODE)));
    const { nudge } = await notch();
    assert.equal(nudge.title, 'That was 1h 31m of focus.');
  });

  test('gentle questions can be switched off', async () => {
    await ask('/settings', { nudgesOff: true });
    await send(every15Seconds(AFTERNOON - 51 * 60_000, 51, () => VIDEO));
    assert.equal((await notch()).nudge, null);
  });
});

describe('an evening', () => {
  let writer;
  before(async () => {
    writer = await startFakeWriter();
    writer.answer = () => JSON.stringify({ headline: 'Well done.', line: 'A good day.' });
    const config = writer.settings;
    brok = await startBrok(9643, undefined, clockAt(timeOf(TODAY, '18:30')), config);
    const code = { front: ['Code', 'plan.ts'], screens: [screen('Code', 'plan.ts')] };
    record(process.env.BROK_DATA, TODAY, stretch(TODAY, '09:00', '12:00', code));
  });
  after(async () => {
    await brok.stop();
    writer.stop();
  });

  test('the summary is ready once and is gone after it was seen', async () => {
    await send([seen(timeOf(TODAY, '18:30'), CODE)]);
    await until(() => saved()?.seen?.[TODAY] === false, 'the summary is ready');
    const day = await notch();
    assert.deepEqual([day.summaryReady, day.line, day.focus, day.goal], [true, 'A good day.', 180, 240]);
    assert.deepEqual(day.blocks, [{ start: 540, end: 720.3 }]);
    assert.deepEqual(day.top, [['build', 180]]);
    await ask('/seen');
    await until(() => saved().seen[TODAY] === true, 'it was seen');
    assert.deepEqual(brok.problems, []);
  });
});

describe('the calendar', () => {
  let mac;
  const event = { title: 'Tea with Ana', start: AFTERNOON + 10 * 60_000, end: AFTERNOON + 40 * 60_000 };
  before(async () => {
    mac = await startFakeNotch();
    brok = await startBrok(9643, undefined, { ...clockAt(AFTERNOON), ...mac.settings });
  });
  after(async () => {
    await brok.stop();
    mac.stop();
  });

  test('says why it does not work', async () => {
    mac.answers['/pim'] = () => ({ error: 'Calendar access is off' });
    mac.letIn();
    await ask('/settings', { calendar: true });
    await until(async () => (await ask('')).settings.calendarError, 'the reason is known');
    assert.equal((await ask('')).settings.calendarError, 'Calendar access is off');
  });

  test('its meetings are part of the day and the next one is announced', async () => {
    const allDay = { title: 'Holiday', allDay: true, start: AFTERNOON, end: AFTERNOON + HOUR_MS };
    mac.answers['/pim'] = () => [
      { ...event, attendees: ['Ana'], location: 'Kitchen' },
      allDay,
      { title: 'Broken', start: AFTERNOON, end: AFTERNOON },
    ];
    await ask('/settings', { calendar: true });
    await until(async () => (await ask('')).meetings.length, 'the calendar was read');
    assert.deepEqual((await ask('')).meetings, [
      { start: 910, end: 940, title: 'Tea with Ana', calendar: true },
    ]);
    assert.deepEqual((await notch()).soon, { title: 'Tea with Ana', start: event.start });
    assert.deepEqual(mac.asked.at(-1), [
      '/pim',
      {
        op: 'events',
        args: { from: timeOf(TODAY, '00:00'), to: timeOf('2026-11-12', '00:00'), wholeNotes: true },
      },
    ]);
    const { next } = await (await brok.post('/brok/app/meet-home')).json();
    assert.deepEqual(next, { ...event, who: ['Ana'], where: 'Kitchen', link: '', brief: null });
  });
});
