import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { startFakeX, GONE_ID } from '../helpers/fake-x.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { chatRow, useSandbox } from '../helpers/sandbox.mjs';

const SITE_PORT = 9610;
const CHROME_PORT = 9611;
const MINUTE = 60_000;
const skip = chromePath ? false : 'Chrome is not installed';
const sandbox = useSandbox({
  BROK_X_TEST: `http://127.0.0.1:${SITE_PORT}`,
  BROK_X_PORT: String(CHROME_PORT),
  BROK_X_WAIT: '150',
  BROK_X_GAP: '200',
  BROK_X_TICK: '100',
  BROK_X_LOOK: '1500',
  BROK_CLAUDE: '/usr/bin/false',
});
const NAMES = 'good thread dropped ignored out who undo late planned dead asleep busy'.split(' ');
const answered = id => ({
  handle: 'northwind',
  id,
  url: `http://127.0.0.1:${SITE_PORT}/northwind/status/${id}`,
  name: 'North',
  text: 'Hello',
  at: 0,
  views: 0,
  replies: 0,
});
const item = (id, status, more) => ({
  id,
  to: null,
  posts: [{ id: `post-${id}`, text: `words ${id}`, clip: '' }],
  clips: [],
  status,
  fault: null,
  ...more,
});
const started = Date.now();
const log = [100, 300, 200, 250].map((views, place) => ({ at: 1, id: `old${place}`, views }));
const ITEMS = {
  good: [item('reply', 'edit', { to: answered('12345') })],
  thread: [
    item('two', 'edit', {
      posts: [
        { id: 'p1', text: 'one', clip: '' },
        { id: 'p2', text: 'two', clip: '' },
      ],
    }),
  ],
  out: [item('now', 'edit'), item('tomorrow', 'later', { at: started + 24 * 60 * MINUTE })],
  late: [
    item('reply', 'later', { to: answered('12345'), at: started - 25 * MINUTE }),
    item('post', 'later', { at: started - 125 * MINUTE }),
  ],
  planned: [item('gone', 'edit', { to: answered(GONE_ID) })],
};
const cardOf = name => ({ id: `card-${name}`, title: name, items: ITEMS[name] || [item('one', 'edit')] });
sandbox.writeDatabase({
  agents: Object.fromEntries(
    NAMES.map(name => [name, { id: name, name, kind: 1, xPosting: true, xHandle: 'yourname' }]),
  ),
  settings: { mainAgentId: 'good' },
  transcripts: Object.fromEntries(
    NAMES.map(name => [
      name,
      [
        chatRow(`card-${name}`, {
          kind: 'send-message',
          message: { type: 'x-card', x: cardOf(name) },
        }),
      ],
    ]),
  ),
});
const { db } = await import('../../backend/src/lib/store.ts');

const { Attention } = await import('../../backend/src/modules/approvals/index.ts');
const { OPS, setTell } = await import('../../backend/src/modules/x/index.ts');
const { findCard } = await import('../../backend/src/modules/x/cards.ts');
const Schedule = await import('../../backend/src/modules/x/schedule/index.ts');
const steady = text =>
  text
    .replace(/\b[12]\d{12}\b/g, '1')
    .replace(/\b5000\d\d\b/g, 'ID')
    .replace(/at \d\d:\d\d/g, 'at 00:00');
const record = useRecording(path.join(import.meta.dirname, 'posting-recorded.json'), steady);
const told = [];
setTell((agentId, text) => told.push([agentId, text]));

let site;
let chrome;
before(async () => {
  if (skip) return;
  site = await startFakeX(SITE_PORT);
  chrome = await startChrome(CHROME_PORT);
});
after(async () => {
  await chrome?.close();
  site?.close();
});

const itemsOf = name => findCard(name, `card-${name}`).card.items;
const statusOf = (name, place = 0) => itemsOf(name)[place].status;
const send = (name, more = {}) =>
  OPS['x-send']({ agentId: name, id: `card-${name}`, item: itemsOf(name)[0].id, ...more });
async function patiently(check, what) {
  for (let tries = 0; tries < 400; tries++) {
    if (check()) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`Never happened: ${what}`);
}
const over = name =>
  patiently(() => !['wait', 'later', 'posting'].includes(statusOf(name)), `${name} is over`);
const seen = name => [
  itemsOf(name),
  told.filter(([agentId]) => agentId === name).map(([, text]) => text),
  Object.values(db.inbox ?? {})
    .flat()
    .filter(each => each.botId === name)
    .map(({ section, title, message, level }) => [section, title, message, level]),
  Attention.recentAlerts(0)
    .filter(({ botId }) => botId === name)
    .map(({ kind, title, message, level }) => [kind, title, message, level]),
  Object.fromEntries(Object.entries(db.agents[name]).filter(([key]) => /^x/.test(key))),
];

test('a post waits, goes out and its numbers are read later', { skip }, async () => {
  site.reset();
  db.agents.good.xLog = structuredClone(log);
  await send('good');
  record('good: waiting', itemsOf('good'));
  await over('good');
  record('good: posted', [...seen('good'), site.posted]);
  await patiently(() => itemsOf('good')[0].stats, 'the numbers are read');
  record('good: numbers', seen('good'));
});

test('a thread that stops halfway keeps what went out', { skip }, async () => {
  site.reset({ failsOnSecond: true });
  await send('thread');
  await over('thread');
  record('thread', [seen('thread'), site.posted.length]);
});

test('a dropped connection is never tried twice', { skip }, async () => {
  site.reset({ answer: 'dropped' });
  await send('dropped');
  await over('dropped');
  await new Promise(resolve => setTimeout(resolve, 1200));
  record('dropped', [seen('dropped'), site.posted.length]);
  await assert.rejects(send('dropped'), /can no longer be changed/);
});

test('a click that did nothing leaves the post open', { skip }, async () => {
  site.reset({ ignoresClick: true });
  await send('ignored');
  await over('ignored');
  record('ignored', seen('ignored'));
});

test('a sign out stops everything that was booked', { skip }, async () => {
  site.reset({ signedIn: false });
  await send('out');
  await over('out');
  record('out', seen('out'));
});

test('another account is noticed and remembered', { skip }, async () => {
  site.reset({ handle: 'other' });
  await send('who');
  await over('who');
  record('who', [seen('who'), site.posted.length]);
});

test('undo stops the post before it goes', { skip }, async () => {
  site.reset();
  await send('undo');
  OPS['x-undo']({ agentId: 'undo', id: 'card-undo', item: 'one' });
  await new Promise(resolve => setTimeout(resolve, 500));
  record('undo', [seen('undo'), site.posted.length]);
});

test('a post whose time passed while Brok was closed stays home', { skip }, () =>
  record('late', seen('late')),
);

test('a booked post that fails is told to somebody who is away', { skip }, async () => {
  site.reset();
  Schedule.plan('planned', 'card-planned', 'gone', Date.now() + 300);
  record('planned: booked', itemsOf('planned'));
  await over('planned');
  record('planned', [seen('planned'), site.posted.length]);
});

test('a browser that does not answer or start posts nothing', { skip }, async () => {
  const error = console.error;
  console.error = () => {};
  process.env.BROK_X_PORT = '9612';
  await send('dead');
  await over('dead');
  record('dead', seen('dead'));
  process.env.BROK_X_PORT = '';
  await send('asleep');
  await over('asleep');
  record('asleep', seen('asleep'));
  process.env.BROK_X_PORT = String(CHROME_PORT);
  console.error = error;
});

test('posts of one Bot keep their distance and have a limit', { skip }, async () => {
  db.agents.busy.xLast = Date.now() + 60 * MINUTE;
  const slot = Schedule.nextSlot('busy');
  assert.equal(slot, db.agents.busy.xLast + 200);
  await send('busy');
  record('busy: later', itemsOf('busy'));
  assert.equal(Schedule.countToday('busy'), 1);
  Schedule.cancelAll('busy');
  record('busy: cancelled', itemsOf('busy'));
  db.agents.busy.xLog = Array.from({ length: 30 }, () => ({ at: Date.now() }));
  assert.equal(Schedule.countToday('busy'), Schedule.MOST_A_DAY);
  await assert.rejects(send('busy'), /30 posts in a day/);
  assert.throws(() => OPS['x-all']({ agentId: 'busy', id: 'card-busy' }), /more than 30 posts/);
});
