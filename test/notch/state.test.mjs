import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { alertsSchema, notchNewsSchema } from '../../shared/notch.ts';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { clockAt } from '../helpers/clock.mjs';
import { startFakeNotch } from '../helpers/fake-notch-app.mjs';
import { startFakeModel } from '../helpers/fake-model.mjs';
import { talkTo, until } from '../helpers/talk.mjs';

const MORNING = new Date(2026, 10, 11, 10).getTime();
const HOUR_MS = 3600_000;
const news = (id, more) => ({
  id,
  at: MORNING - HOUR_MS,
  botId: 'nova',
  botName: 'Nova',
  section: 'done',
  title: `Title ${id}`,
  message: 'Message',
  key: null,
  level: 'attention',
  count: 1,
  read: false,
  feed: false,
  ...more,
});
const routine = (id, agentId, schedule, isEnabled = true) => ({
  id,
  agentId,
  name: id,
  prompt: 'Look',
  schedule,
  isEnabled,
  createdAt: MORNING - HOUR_MS,
  runs: [],
});
let brok;
let mac;
let model;
async function state() {
  const news = await (await brok.get('/brok/notch')).json();
  notchNewsSchema.parse(news);
  return news;
}
const post = async (address, body) => (await brok.post(`/brok/${address}`, body)).json();

before(async () => {
  [mac, model] = await Promise.all([startFakeNotch(), startFakeModel(9653)]);
  const database = structuredClone(TEAM);
  Object.assign(database.agents.nova, { avatarColor: 'red', faceColor: 'green', avatarShape: 'star' });
  Object.assign(database.agents.nova, { brain: { via: 'server', model: 'small-model' }, access: 'full' });
  Object.assign(database, {
    inbox: [
      news('one'),
      news('two', { section: 'heads', title: '' }),
      news('read', { read: true }),
      news('feed', { feed: true }),
      news('error', { section: 'errors' }),
      news('three'),
      news('four'),
    ],
    routines: {
      late: routine('late', 'nova', '0 20 * * *'),
      noon: routine('noon', 'nova', '0 12 * * *'),
      off: routine('off', 'nova', '0 11 * * *', false),
      gone: routine('gone', 'nobody', '0 11 * * *'),
    },
  });
  const env = { ...clockAt(MORNING), ...mac.settings };
  brok = await startBrok(9648, database, env, { serverUrl: model.url });
  mac.letIn();
});
after(async () => {
  await brok.stop();
  mac.stop();
  model.stop();
});

test('the notch sees the Bots, what is ready and what comes next', async () => {
  const { now, day, plan, ...seen } = await state();
  assert.ok(now >= MORNING);
  assert.equal(day.date, '2026-11-11');
  assert.deepEqual(
    Object.keys(plan),
    ['percent', 'out'].filter(name => name in plan),
  );
  assert.deepEqual(seen, {
    main: 'brok',
    bots: [
      { id: 'brok', name: 'Brok', color: '', shape: '' },
      { id: 'nova', name: 'Nova', color: 'green', shape: 'star' },
    ],
    working: [],
    ready: [
      { ...seen.ready[0], id: 'one', title: 'Title one', section: 'done' },
      { ...seen.ready[1], id: 'two', title: 'Message', section: 'heads' },
      { ...seen.ready[2], id: 'three', title: 'Title three', section: 'done' },
    ],
    unread: 5,
    pending: [],
    next: { at: MORNING + 2 * HOUR_MS, name: 'noon', botId: 'nova' },
    language: '',
    mac: null,
    meet: null,
    talk: { language: '', changed: null, lookups: [], found: [] },
  });
  assert.deepEqual(Object.keys(seen.ready[0]), [
    'id',
    'botId',
    'botName',
    'title',
    'message',
    'at',
    'read',
    'section',
  ]);
});

test('a working Bot shows its step', async () => {
  const talk = talkTo(brok);
  await talk.send('nova', 'scene:wait');
  const [nova] = await until(async () => {
    const { working } = await state();
    return working.length && working;
  }, 'Nova works');
  assert.deepEqual(
    [nova.id, nova.color, nova.step, nova.kind, nova.steps],
    ['nova', 'green', 'Thinking', 'think', []],
  );
  assert.ok(nova.word && nova.startedAt >= MORNING);
  await talk.stop('nova');
  await until(async () => !(await state()).working.length, 'Nova stopped');
});

test('alerts, approvals and the Mac answer when nothing is there', async () => {
  const alerts = await (await brok.get('/brok/alerts?after=0')).json();
  assert.deepEqual(alertsSchema.parse(alerts), { alerts: [], unread: 5 });
  assert.deepEqual(await post('approve', { requestId: 'nothing' }), { ok: false });
  assert.deepEqual(await post('mac/stop'), { ok: false });
  assert.deepEqual(await post('mac/warm'), { ok: false });
  assert.deepEqual(await post('card/state', { id: 'nothing' }), { ok: false });
  assert.deepEqual(await post('wake'), { started: 0 });
});

test('permissions come from the Mac', async () => {
  assert.match((await (await brok.get('/brok/permissions')).json()).error, /could not do that \(404\)/);
  mac.answers['/permissions'] = () => ({ microphone: 'granted' });
  mac.answers['/permissions/open'] = () => ({ ok: true });
  assert.deepEqual(await (await brok.get('/brok/permissions')).json(), { microphone: 'granted' });
  assert.deepEqual(await post('permissions/open', { kind: 'a&b' }), { ok: true });
  assert.equal(mac.asked.at(-1)[0], '/permissions/open?kind=a%26b');
});

test('the schedule of a routine can be changed', async () => {
  const changed = await post('routines/schedule', { id: 'noon', schedule: '0 13 * * *' });
  assert.equal(changed.schedule, '0 13 * * *');
  assert.ok(changed.when);
  assert.equal((await state()).next.at, MORNING + 3 * HOUR_MS);
  assert.deepEqual(brok.problems, []);
});
