import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { startFakeCall } from '../helpers/fake-call.mjs';
import { startFakeDeepgram, word } from '../helpers/fake-deepgram.mjs';
import { startFakeNotch } from '../helpers/fake-notch-app.mjs';
import { startFakeWriter } from '../helpers/fake-writer.mjs';
import { until } from '../helpers/talk.mjs';

const PORT = 9844;
const CHROME_PORT = 9847;
const skip = chromePath ? false : 'Chrome is not installed';
const MINUTE = 60_000;
const LINK = 'https://meet.google.com/abc-defg-hij';
const dayIn = ms => new Date(Date.now() + ms).toLocaleDateString('sv-SE');
const PRINTER = `${LINK}|Call with the printer|${dayIn(5 * MINUTE)}`;
let brok;
let chrome;
let call;
let deepgram;
let writer;
let notch;
let events;
let reply = 'The posters cost 3.20 each — said Mara.';

const act = async (name, body = {}) => (await brok.post(`/brok/app/${name}`, body)).json();
const home = () => act('meet-home');
const visit = async () => (await home()).visit;
const state = wanted => until(async () => (await visit())?.state === wanted, `Brok is ${wanted}`);
const seat = (key, part) => act('meet-seat', { key, ...part });
const nobody = () => until(async () => !(await visit()), 'the visit is over');
const event = (title, startsIn, part = {}) => ({
  title,
  start: Date.now() + startsIn,
  end: Date.now() + startsIn + 30 * MINUTE,
  attendees: ['Mara', 'Tom'],
  ...part,
});

before(async () => {
  if (skip) return;
  [call, deepgram, writer, notch, chrome] = await Promise.all([
    startFakeCall(),
    startFakeDeepgram(),
    startFakeWriter(),
    startFakeNotch(),
    startChrome(CHROME_PORT),
  ]);
  writer.answer = ({ system }) =>
    system.includes('sits in a video call')
      ? JSON.stringify({ answer: reply })
      : JSON.stringify({
          title: 'Posters',
          line: 'The price is fixed.',
          summary: [{ text: 'Price', at: '0:01' }],
        });
  events = [
    event('Call with the printer', 5 * MINUTE, { notes: `Join: <a href="${LINK}?hs=1">here</a>` }),
    event('Lunch', 20 * MINUTE, { location: 'The canteen' }),
  ];
  notch.answers['/pim'] = () => events;
  brok = await startBrok(
    PORT,
    TEAM,
    {
      ...deepgram.settings,
      ...notch.settings,
      BROK_JOIN_PORT: String(CHROME_PORT),
      BROK_JOIN_SITE: call.url,
      BROK_JOIN_LOOK: '250',
      BROK_JOIN_TICK: '300',
    },
    { ...writer.settings, deepgramKey: 'made-up' },
  );
  notch.letIn();
  await act('meet-settings', { calendar: true });
  await until(async () => (await home()).today.length === 2, 'the calendar is read');
});
after(async () => {
  await Promise.all([chrome?.close(), brok?.stop()]);
  for (const fake of [call, deepgram, writer, notch]) fake?.stop();
});

test('nobody is sent anywhere until the user says so', { skip }, async () => {
  const { today } = await home();
  assert.deepEqual(
    today.map(({ title, hasLink, seat, state }) => [title, hasLink, seat, state]),
    [
      ['Call with the printer', true, 'me', ''],
      ['Lunch', false, 'me', ''],
    ],
  );
  assert.match((await seat(`|Lunch|${dayIn(20 * MINUTE)}`, { seat: 'listen' })).error, /no call link/);
  assert.match((await seat('made up', { seat: 'listen' })).error, /not in your calendar/);
  assert.ok((await seat(PRINTER, { seat: 'boss' })).error);
  assert.equal(call.told.length, 0);
});

test('Brok goes in by the front door, under its own name', { skip }, async () => {
  const { today } = await seat(PRINTER, { seat: 'away', say: 'We are on time' });
  assert.equal(today[0].say, 'We are on time');
  await act('meet-go-again', { key: PRINTER });
  await state('waiting');
  assert.deepEqual(call.said('asked'), ['Brok, for Sam']);
  assert.equal(call.said('muted').length, 1);
  assert.equal((await home()).live, null);
  call.order('letIn');
  await state('in');
  const { live } = await home();
  assert.equal(live.title, 'Call with the printer');
  assert.equal(live.host, 'visit');
  assert.equal(live.visit.mayAnswer, true);
});

test('it says who it is, and what the user asked it to say', { skip }, async () => {
  await until(() => deepgram.lines[0]?.sound.length > 2, 'the sound arrives');
  deepgram.lines[0].say([word('Morning', 0), word('all.', 0.5)]);
  await until(() => call.said('wrote').length === 1, 'the greeting');
  assert.equal(
    call.said('wrote')[0],
    'Hello, I am Brok, an assistant. I write notes for Sam. Sam asked me to say: We are on time',
  );
});

test('it answers in the chat when someone says its name, and only then', { skip }, async () => {
  call.order('say', 'Mara', 'Did we fix the price?');
  await until(async () => (await home()).live.lines.some(({ who }) => who === 'Mara'), 'the chat is noted');
  assert.equal(call.said('wrote').length, 1);
  deepgram.lines[0].say([word('Brok,', 2, 1), word('do', 2.5, 1), word('you', 3, 1), word('know?', 3.5, 1)]);
  await until(() => call.said('wrote').length === 2, 'the answer');
  assert.equal(call.said('wrote')[1], 'The posters cost 3.20 each, said Mara.');
  const { user, system } = writer.asked.at(-1);
  assert.match(system, /Never promise/);
  assert.match(user, /Mara: Did we fix the price\?/);
  await until(
    async () => (await home()).live.lines.some(({ who }) => who === 'Brok'),
    'its own words are noted',
  );
});

test('it keeps quiet when it only listens', { skip }, async () => {
  await act('meet-may-answer', { isOn: false });
  reply = 'I should not say this';
  call.order('say', 'Tom', 'I think you left the meeting early. Brok, are you sure?');
  await until(
    async () => (await home()).live.lines.some(({ who }) => who === 'Tom'),
    'the question is noted',
  );
  await new Promise(resolve => setTimeout(resolve, 700));
  assert.equal(call.said('wrote').length, 2);
  assert.equal((await visit()).state, 'in');
  call.order('say', 'Mara', 'The posters cost 3.20 each, said Mara. And the paper is 90.');
  await until(
    async () => (await home()).live.lines.some(({ text }) => text.includes('paper is 90')),
    'words that repeat an answer are noted too',
  );
});

test('sent out, it leaves and writes the notes', { skip }, async () => {
  await act('meet-send-out');
  await nobody();
  assert.equal(call.said('left').length, 1);
  const { today, list, live } = await home();
  assert.equal(live, null);
  assert.equal(today[0].state, 'left');
  const asked = call.said('asked').length;
  events = [event('Same call, other name', -MINUTE, { url: LINK })];
  await act('meet-settings', { calendar: true });
  await until(async () => (await home()).today.length === 1, 'the calendar is read again');
  assert.equal((await home()).today[0].state, 'left');
  assert.equal(call.said('asked').length, asked);
  await until(async () => (await home()).list[0].state === 'done', 'the notes are written');
  const { lines } = await act('meet-get', { id: list[0].id });
  assert.deepEqual([...new Set(lines.map(({ who }) => who))].sort(), [
    'Brok',
    'Mara',
    'Speaker 1',
    'Speaker 2',
    'Tom',
  ]);
});

test('it says why when nobody lets it in', { skip }, async () => {
  await act('meet-go', { link: 'https://meet.google.com/xyz-abcd-efg' });
  await state('waiting');
  call.order('refuse');
  await nobody();
  assert.equal((await home()).live, null);
  assert.match(
    (await act('meet-go', { link: 'https://example.com/call' })).error,
    /Google Meet, Zoom or Teams/,
  );
});

test('it goes by itself when the time comes, once, and leaves when the call ends', { skip }, async () => {
  const before = call.said('asked').length;
  events = [event('Weekly', 20_000, { url: 'https://studio.zoom.us/j/12345678901?pwd=abc' })];
  await act('meet-settings', { calendar: true });
  await until(async () => (await home()).today[0]?.title === 'Weekly', 'the calendar is read again');
  const { today } = await home();
  await seat(today[0].key, { seat: 'listen' });
  await state('waiting');
  call.order('letIn');
  await state('in');
  assert.equal((await visit()).mayAnswer, false);
  call.order('end');
  await nobody();
  await new Promise(resolve => setTimeout(resolve, 900));
  assert.equal(call.said('asked').length, before + 1);
  assert.equal((await home()).today[0].state, 'left');
});
