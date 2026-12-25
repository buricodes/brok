import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const now = Date.now();
const runsOf = (count, more = {}) =>
  Array.from({ length: count }, (_, i) => ({
    id: `run${i}`,
    startedAt: now - (count - i) * 6 * HOUR,
    finishedAt: now - (count - i) * 6 * HOUR + 60_000,
    reason: 'schedule',
    status: 'completed',
    quiet: true,
    costUsd: 1,
    ...more,
  }));
const routine = (id, more) => ({
  id,
  agentId: 'nova',
  name: id,
  prompt: 'Look',
  schedule: '0 */6 * * *',
  isEnabled: true,
  createdAt: now - 30 * DAY,
  lastCheck: now,
  runs: [],
  ...more,
});
const spent = (source, costUsd) => ({ at: now - DAY, agentId: 'nova', source, costUsd });

let brok;
const call = async (op, body) => {
  const response = await brok.post(`/brok/app/${op}`, body);
  return { status: response.status, ...(await response.json()) };
};
const tip = (answer, kind, id) => answer.tips.find(one => one.kind === kind && one.id === id);
const stored = async () => {
  await new Promise(resolve => setTimeout(resolve, 150));
  return JSON.parse(fs.readFileSync(path.join(process.env.BROK_DATA, 'brok-db.json'), 'utf8'));
};

before(async () => {
  const database = structuredClone(TEAM);
  Object.assign(database.agents.nova, { sessionId: 'session1', contextTokens: 200_000 });
  Object.assign(database, {
    usageBackfilled: true,
    routines: {
      quiet: routine('quiet', { runs: runsOf(10) }),
      ready: routine('ready', {
        schedule: '0 9 * * *',
        runs: runsOf(3, { quiet: undefined }),
        lighter: { status: 'ready', normal: { costUsd: 1, ms: 5, runs: 3 }, script: 'secret', at: 1 },
      }),
      gone: routine('gone', { agentId: 'nobody', runs: runsOf(10) }),
    },
    usage: [spent('automation', 13), spent('user', 5), spent('other', 2)],
  });
  brok = await startBrok(9704, database);
});
after(() => brok.stop());

test('the parts say where the plan goes', async () => {
  const { parts } = await call('savings');
  assert.deepEqual(parts, [
    { kind: 'routine', bot: 'Nova', name: 'quiet', share: 0.5 },
    { kind: 'routine', bot: 'Nova', name: 'ready', share: 0.15 },
    { kind: 'chats', share: 0.25 },
    { kind: 'rest', share: 0.1 },
  ]);
});

test('a routine that mostly finds nothing can run once a day, and back again', async () => {
  const base = { id: 'quiet', bot: 'nova', name: 'quiet', kind: 'daily' };
  assert.deepEqual(tip(await call('savings'), 'daily', 'quiet'), {
    ...base,
    status: 'ask',
    quiet: 10,
    of: 10,
    less: 2,
  });
  const after = await call('save-daily', { id: 'quiet' });
  assert.deepEqual(tip(after, 'daily', 'quiet'), { ...base, status: 'on', when: 'once a day at 9:00' });
  const { savings, routines } = await stored();
  assert.deepEqual([savings.quiet.was, savings.quiet.set], ['0 */6 * * *', '0 9 * * *']);
  assert.equal(routines.quiet.schedule, '0 9 * * *');
  const back = await call('save-daily-undo', { id: 'quiet' });
  assert.equal(tip(back, 'daily', 'quiet').status, 'ask');
  const restored = await stored();
  assert.equal(restored.routines.quiet.schedule, '0 */6 * * *');
  assert.deepEqual(restored.savings, {});
});

test('a lighter way is shown without its script', async () => {
  assert.deepEqual(tip(await call('savings'), 'light', 'ready'), {
    id: 'ready',
    bot: 'nova',
    name: 'ready',
    kind: 'light',
    share: 0.15,
    status: 'ready',
    normal: { costUsd: 1, ms: 5, runs: 3 },
    at: 1,
  });
  const left = await call('save-leave', { id: 'ready' });
  assert.equal(tip(left, 'light', 'ready'), undefined);
  assert.equal((await call('save-use', { id: 'ready' })).error, 'There is no script to use yet.');
});

test('a long chat can be made lighter', async () => {
  assert.deepEqual(tip(await call('savings'), 'long', 'nova'), {
    kind: 'long',
    id: 'nova',
    bot: 'nova',
    status: 'ask',
    tokens: 200_000,
  });
  const after = await call('save-fresh', { id: 'nova' });
  assert.deepEqual(tip(after, 'long', 'nova'), { kind: 'long', id: 'nova', bot: 'nova', status: 'busy' });
  assert.equal((await stored()).agents.nova.wantsFresh, true);
  assert.equal((await call('save-fresh', { id: 'brok' })).error, 'That chat cannot start lighter just now.');
});

test('a routine that is gone is refused', async () => {
  const wrong = await call('save-daily', { id: 'missing' });
  assert.deepEqual([wrong.status, wrong.error], [400, 'That routine changed. Set its time in Routines.']);
});
