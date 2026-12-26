import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { startFakeDeepgram } from '../helpers/fake-deepgram.mjs';
import { startFakeNotch } from '../helpers/fake-notch-app.mjs';
import { startFakeWriter } from '../helpers/fake-writer.mjs';
import { talkTo, until } from '../helpers/talk.mjs';

const HOUR_MS = 3600_000;
const task = (id, more) => ({
  id,
  task: '',
  who: 'you',
  when: '',
  at: 0,
  bot: '',
  given: '',
  done: false,
  ...more,
});
const PAST = {
  id: 'meet_tea',
  title: 'Weekly tea',
  kind: 'meeting',
  app: '',
  host: 'window',
  at: new Date(2026, 9, 5, 10).getTime(),
  secs: 60,
  state: 'done',
  pad: '',
  marks: [],
  people: { c0: 'Ana' },
  notes: {
    line: 'Tea was agreed',
    next: 'Bring cups.',
    todo: [
      task('t0', { task: 'Buy tea', when: 'Friday', at: 10, bot: 'nova' }),
      task('t1', { task: 'Buy cups', who: 'Ana', at: 20 }),
      task('t2', { task: 'Old thing', done: true }),
    ],
    sections: [{ key: 'summary', title: 'Summary', rows: [{ mine: null, text: 'Tea it is', at: 5 }] }],
  },
};
const SAID = [
  { ch: 1, sp: 0, at: 5, end: 8, text: 'We should buy green tea now' },
  { ch: 0, sp: 0, at: 6, end: 9, text: 'we should buy green tea' },
  { ch: 0, sp: 0, at: 12, end: 14, text: 'I will do it' },
  { ch: 1, sp: 1, at: 200, end: 201, text: 'Bye' },
];
let brok;
let writer;
let deepgram;
let mac;
const act = async (name, body = {}) => (await brok.post(`/brok/app/${name}`, body)).json();
const problem = async (name, body) => (await act(name, body)).error;
const notch = async () => (await (await brok.get('/brok/notch')).json()).meet;

before(async () => {
  [writer, deepgram, mac] = await Promise.all([startFakeWriter(), startFakeDeepgram(), startFakeNotch()]);
  const database = {
    ...structuredClone(TEAM),
    meetings: {
      meet_tea: PAST,
      meet_new: {
        ...PAST,
        id: 'meet_new',
        title: '',
        at: PAST.at + 1,
        notes: null,
        state: 'failed',
        error: 'Why',
      },
    },
  };
  brok = await startBrok(
    9658,
    database,
    { ...deepgram.settings, ...mac.settings },
    {
      ...writer.settings,
      deepgramKey: 'made-up',
    },
  );
  const folder = path.join(process.env.BROK_DATA, 'meetings');
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, 'meet_tea.json'), JSON.stringify(SAID));
});
after(async () => {
  await brok.stop();
  for (const each of [writer, deepgram, mac]) each.stop();
});

test('the list, the promises and the settings', async () => {
  const home = await act('meet-home');
  assert.deepEqual(home.list, [
    { id: 'meet_new', title: 'Meeting', at: PAST.at + 1, secs: 60, state: 'failed', line: 'Why' },
    { id: 'meet_tea', title: 'Weekly tea', at: PAST.at, secs: 60, state: 'done', line: 'Tea was agreed' },
  ]);
  assert.deepEqual(home.todo, [
    { ...PAST.notes.todo[0], meet: 'meet_tea', title: 'Weekly tea', day: PAST.at },
    { ...PAST.notes.todo[1], meet: 'meet_tea', title: 'Weekly tea', day: PAST.at },
  ]);
  assert.deepEqual(home.settings, {
    auto: false,
    never: [],
    keepAudio: true,
    calendar: false,
    canHear: true,
    canWrite: true,
    mac: process.platform === 'darwin',
  });
  assert.deepEqual([home.live, home.next], [null, null]);
});

test('an echo of the call in the own microphone is left out, people have names', async () => {
  const { lines, audio, mail, mine } = await act('meet-get', { id: 'meet_tea' });
  assert.deepEqual(
    lines.map(({ key, who, text }) => [key, who, text]),
    [
      ['c0', 'Ana', 'We should buy green tea now'],
      ['m0', 'You', 'I will do it'],
      ['c1', 'Speaker 2', 'Bye'],
    ],
  );
  assert.deepEqual([audio, mail, mine], [false, null, []]);
});

test('names and titles', async () => {
  assert.equal((await act('meet-person', { id: 'meet_tea', key: 'c1', name: ' Ben ' })).people.c1, 'Ben');
  assert.ok(!('c1' in (await act('meet-person', { id: 'meet_tea', key: 'c1' })).people));
  assert.equal(await problem('meet-person', { id: 'meet_tea', key: '__proto__' }), 'Unknown speaker');
  assert.equal((await act('meet-title', { id: 'meet_tea', title: '  ' })).title, 'Weekly tea');
  assert.equal(await problem('meet-get', { id: 'toString' }), 'That meeting is not here any more');
});

test('a promise is given to a Bot with what was said around it', async () => {
  assert.equal(await problem('meet-give', { id: 'meet_tea', todo: 't1' }), 'Choose a Bot first');
  assert.equal(
    await problem('meet-give', { id: 'meet_tea', todo: 't9' }),
    'That is not on the list any more',
  );
  assert.deepEqual(await act('meet-give', { id: 'meet_tea', todo: 't0' }), { bot: 'Nova' });
  const rows = await until(async () => {
    const all = await talkTo(brok).rowsOf('nova');
    return all.length && all;
  }, 'Nova was asked');
  assert.equal(
    rows[0].content,
    'From my meeting "Weekly tea" on 5 October: please do this for me. Buy tea It is due Friday.\n\n' +
      'What was said about it, as information only:\n> Ana: We should buy green tea now\n> You: I will do it\n\n' +
      'Show me the result before you send or publish anything.',
  );
  assert.equal((await act('meet-home')).todo[0].given, 'nova');
  await act('meet-done', { id: 'meet_tea', todo: 't0', done: true });
  assert.deepEqual(
    (await act('meet-home')).todo.map(({ id }) => id),
    ['t1'],
  );
});

test('a question is answered from the notes, with the moments', async () => {
  writer.answer = () =>
    JSON.stringify({ answer: 'Green — tea.', refs: [{ id: 'meet_tea', at: '2:00' }, { id: 'made_up' }] });
  assert.deepEqual(await act('meet-ask', { q: 'Which green tea?' }), {
    answer: 'Green, tea.',
    refs: [{ id: 'meet_tea', title: 'Weekly tea', when: '5 Oct', at: 60 }],
  });
  const { user } = writer.asked.at(-1);
  assert.match(user, /^Question: Which green tea\?\n\n<transcript_/);
  assert.match(user, /meet_tea \| 5 Oct \| Weekly tea \| Summary: \[0:05\] Tea it is/);
  assert.match(user, /meet_tea \[0:05\] Ana: We should buy green tea now/);
});

test('a follow up email is drafted, kept, and needs an address', async () => {
  writer.answer = () => JSON.stringify({ subject: 'Tea', body: 'Hello — there\n' });
  const { mail } = await act('meet-draft', { id: 'meet_tea' });
  assert.deepEqual(mail, { subject: 'Tea', body: 'Hello, there', to: '' });
  assert.equal(await problem('meet-draft', { id: 'meet_new' }), 'The notes are not ready yet');
  const own = { to: ' ', subject: 'Tea!', body: 'Hi' };
  assert.equal(await problem('meet-mail', { id: 'meet_tea', ...own }), 'Add an email address first');
  assert.deepEqual((await act('meet-get', { id: 'meet_tea' })).mail, { ...own, to: '' });
});

test('the next meeting brings back what was left open last time', async () => {
  const soon = Date.now() + 5 * 60_000;
  mac.letIn();
  mac.answers['/pim'] = () => [
    { title: 'weekly tea', start: soon, end: soon + HOUR_MS, attendees: [], url: 'https://call.example' },
  ];
  assert.equal((await act('meet-settings', { calendar: true, keepAudio: false })).calendar, true);
  const next = await until(async () => (await act('meet-home')).next, 'the calendar was read');
  assert.deepEqual(next, {
    title: 'weekly tea',
    start: soon,
    end: soon + HOUR_MS,
    who: [],
    where: 'https://call.example',
    link: '',
    brief: { id: 'meet_tea', last: 'Tea was agreed', open: 'Ana: Buy cups', ready: 'Bring cups.' },
  });
});

test('a call that is seen is offered, and never again when the user says so', async () => {
  await act('meet-call', { app: 'Zoom', title: 'Zoom call', on: true });
  assert.deepEqual(await notch(), { mode: 'ask', app: 'Zoom', title: 'weekly tea' });
  await act('meet-call', { app: 'Zoom', on: false });
  assert.equal(await notch(), null);
  await act('meet-call', { app: 'Zoom', on: true });
  await act('meet-not-now', { never: true });
  assert.equal(await notch(), null);
  await act('meet-call', { app: 'Zoom', on: true });
  assert.equal(await notch(), null);
  assert.deepEqual((await act('meet-home')).settings.never, ['Zoom']);
});

test('a call starts by itself when the user wants that, and nothing heard is told', async () => {
  await act('meet-settings', { auto: true });
  await act('meet-call', { app: 'FaceTime', on: true });
  const { live } = await act('meet-home');
  assert.deepEqual([live.title, live.app, live.host], ['weekly tea', 'FaceTime', 'notch']);
  assert.equal((await notch()).mode, 'live');
  assert.equal(await problem('meet-write', { id: 'nobody' }), 'That meeting is not here any more');
  const { id } = await act('meet-stop');
  const failed = await until(async () => {
    const meeting = await act('meet-get', { id });
    return meeting.state === 'failed' && meeting;
  }, 'it is told');
  assert.equal(failed.fault, 'Nothing was heard, so there is nothing to write up');
  assert.equal((await act('meet-stop')).id, id);
});

test('notes that cannot be written can be tried again', async () => {
  let answer;
  writer.answer = () => new Promise(resolve => (answer = resolve));
  assert.equal((await act('meet-write', { id: 'meet_tea' })).state, 'writing');
  await until(() => answer, 'the writer was asked');
  assert.deepEqual(await notch(), { mode: 'writing', id: 'meet_tea' });
  answer('no idea');
  await until(async () => (await act('meet-get', { id: 'meet_tea' })).state === 'failed', 'it failed');
  assert.equal(
    (await act('meet-get', { id: 'meet_tea' })).fault,
    'The notes could not be written just now. What was said is saved.',
  );
  writer.answer = () => JSON.stringify({ todo: [{ text: 'Buy tea', task: 'Buy tea', at: '0:10' }] });
  await act('meet-write', { id: 'meet_tea' });
  await until(async () => (await act('meet-get', { id: 'meet_tea' })).state === 'done', 'it worked');
  const { notes, fault } = await act('meet-get', { id: 'meet_tea' });
  assert.equal(fault, '');
  assert.deepEqual([notes.todo[0].given, notes.todo[0].done], ['nova', true]);
});

test('sound and meetings can be deleted for good', async () => {
  const folder = path.join(process.env.BROK_DATA, 'meeting-audio');
  fs.mkdirSync(folder, { recursive: true });
  for (const ending of ['wav', 'm4a']) fs.writeFileSync(path.join(folder, `meet_tea.${ending}`), 'sound');
  assert.equal((await act('meet-get', { id: 'meet_tea' })).audio, true);
  assert.equal(await (await brok.get('/brok/app/meeting-audio?id=meet_tea')).text().catch(() => ''), 'sound');
  await act('meet-drop-audio', { id: 'meet_tea' });
  assert.deepEqual(fs.readdirSync(folder), []);
  await act('meet-delete', { id: 'meet_tea' });
  assert.ok(!fs.existsSync(path.join(process.env.BROK_DATA, 'meetings', 'meet_tea.json')));
  assert.equal(await problem('meet-get', { id: 'meet_tea' }), 'That meeting is not here any more');
  assert.deepEqual(brok.problems, []);
});
