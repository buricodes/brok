import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { startFakeNotch } from '../helpers/fake-notch.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

process.env.TZ = 'Europe/London';
const NOTCH_PORT = 9682;
const sandbox = useSandbox({ BROK_NOTCH_URL: `http://127.0.0.1:${NOTCH_PORT}` });
const { AppleApps } = await import('../../backend/src/modules/mac/index.ts');
const compare = useRecording(path.join(import.meta.dirname, 'apple-apps-recorded.json'));
const run = (name, input) => AppleApps.TOOLS.find(tool => tool.name === name).run('brok', input);
const time = text => Date.parse(`2031-03-0${text}:00Z`);
const asked = [];
const answers = {
  events: () => [
    {
      title: 'Dentist',
      calendar: 'Home',
      start: time('4T09:00'),
      end: time('4T10:00'),
      location: 'Town',
      attendees: ['Ada', 'Ben'],
      repeats: true,
      url: 'https://example.com',
      notes: 'bring\n  the card',
    },
    { calendar: 'Work', start: time('5T00:00'), end: time('6T00:00'), allDay: true },
  ],
  addEvent: () => ({ calendar: 'Home' }),
  calendars: () => [
    { title: 'Home', account: 'iCloud', writable: true },
    { title: 'Holidays', account: 'Other', writable: false },
  ],
  reminders: () => [
    {
      id: 'r1',
      title: 'Pay rent',
      list: 'Home',
      due: 1000,
      dueHasTime: true,
      priority: 1,
      notes: 'by\ncard',
    },
    { id: 'r2', title: 'Old', list: 'Home', completed: true, due: 1000, priority: 5 },
    { id: 'r3', title: 'Some day', list: 'Home', priority: 9 },
  ],
  addReminder: ({ title, due, dueHasTime }) => ({ id: 'r4', title, list: 'Home', due, dueHasTime }),
  completeReminder: ({ completed }) => ({ title: 'Pay rent', completed }),
  contacts: () => [
    {
      name: 'Ada',
      nickname: 'A',
      jobTitle: 'Baker',
      organisation: 'Bread',
      phones: [{ label: 'home', value: '1' }, { value: '2' }],
      emails: [{ label: 'work', value: 'ada@example.com' }],
      addresses: ['Town'],
      birthday: '--05-01',
    },
    { organisation: 'Bank', phones: [], emails: [], addresses: [] },
    { phones: [], emails: [], addresses: [] },
  ],
  notes: ({ op }) => {
    const note = {
      id: 'n1',
      name: 'List',
      folder: 'Notes',
      modified: '2031-03-04T10:00:00Z',
      preview: 'milk\nbread',
      text: 'milk\nbread',
    };
    return op === 'search' ? [note] : op === 'create' ? { ...note, folder: '' } : note;
  },
};
let notch;
let instead = null;

before(async () => {
  notch = await startFakeNotch(NOTCH_PORT, sandbox.folder);
  notch.answers['/pim'] = given => {
    asked.push(given);
    return instead ? instead(given) : answers[given.op](given.args);
  };
});
after(() => notch.stop());

const CALLS = [
  ['calendar_events', { from: '2031-03-04', days: 2 }],
  ['calendar_events', { from: '2031-03-04T08:30', to: '2031-03-05', calendar: 'Home', query: 'x' }],
  ['calendar_events', { from: '2031-03-04', days: 9999 }],
  ['add_calendar_event', { title: 'Tea', start: '2031-03-04T15:00', alert_minutes: 10, location: 'Here' }],
  ['add_calendar_event', { title: 'Trip', start: '2031-03-04', end: '2031-03-05' }],
  [
    'add_calendar_event',
    { title: 'Trip', start: '2031-03-04T10:00', all_day: true, notes: 'n', calendar: 'Work' },
  ],
  ['list_calendars', {}],
  ['list_calendars', { kind: 'reminders' }],
  ['reminders', { list: 'Home', include_completed: true }],
  ['add_reminder', { title: 'Call', due: '2031-03-04T15:00', priority: 'high' }],
  ['add_reminder', { title: 'Call', due: '2031-03-04', list: 'Home', notes: 'n', priority: 'odd' }],
  ['add_reminder', { title: 'Call' }],
  ['complete_reminder', { id: 'r1' }],
  ['complete_reminder', { id: 'r1', undo: true }],
  ['find_contact', { query: 'a' }],
  ['search_notes', {}],
  ['search_notes', { query: 'milk', limit: 3 }],
  ['read_note', { id: 'n1' }],
  ['add_note', { title: 'List', text: 'x', folder: 'Notes' }],
  ['append_to_note', { id: 'n1', text: 'x' }],
];

test('every tool asks the Mac and answers as before', async () => {
  for (const [name, input] of CALLS) {
    asked.length = 0;
    const answer = await run(name, input);
    compare(`${name} ${JSON.stringify(input)}`, { asked: [...asked], answer });
  }
});

test('the tools are described as before', () => compare('tools', AppleApps.TOOLS));

test('nothing found is said in words', async () => {
  instead = () => [];
  const from = '2031-03-04';
  assert.equal(
    await run('calendar_events', { from }),
    'No events between Tue, 4 Mar 2031 and Tue, 4 Mar 2031.',
  );
  assert.equal(await run('reminders', {}), 'No reminders.');
  assert.equal(await run('list_calendars', {}), 'None.');
  assert.equal(await run('find_contact', { query: 'Zed' }), 'Nobody in Contacts matches "Zed".');
  assert.equal(await run('search_notes', { query: 'Zed' }), 'No notes contain "Zed".');
  assert.equal(await run('search_notes', {}), 'No notes.');
  instead = null;
});

test('a bad date, an error and a missing permission are explained', async () => {
  await assert.rejects(run('calendar_events', { from: 'soon' }), /Could not read the date "soon"/);
  instead = () => ({ error: 'No such list' });
  await assert.rejects(run('reminders', {}), /No such list/);
  instead = () => ({ status: 403 });
  await assert.rejects(run('calendar_events', {}), /Calendar access is needed/);
  await assert.rejects(run('list_calendars', { kind: 'reminders' }), /Reminders access is needed/);
  await assert.rejects(run('find_contact', { query: 'x' }), /Contacts access is needed/);
  await assert.rejects(run('read_note', { id: 'x' }), /permission to use Notes/);
  instead = null;
});
