import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useSandbox } from '../helpers/sandbox.mjs';
import { TEAM } from '../helpers/brok.mjs';

const PLAN = path.join(path.dirname(fileURLToPath(import.meta.url)), '../helpers/fake-plan.mjs');
const sandbox = useSandbox({ BROK_CLAUDE: PLAN });
sandbox.writeDatabase(TEAM);
const Usage = await import('../../backend/src/modules/usage/index.ts');
const Config = await import('../../backend/src/config/config.ts');
const { db } = await import('../../backend/src/lib/store.ts');
const DAY = 24 * 3600_000;
const spent = (agentId, costUsd, more = {}) => ({
  at: Date.now(),
  agentId,
  source: 'user',
  costUsd,
  ...more,
});

let alerts = [];
Usage.onSpike((...given) => alerts.push(given));
beforeEach(() => {
  alerts = [];
  db.usage = [];
  delete db.agents.nova.spikeAlertDay;
});

test('every model has its price', () => {
  const million = { input_tokens: 1e6, output_tokens: 1e6 };
  const both = model => Usage.priceUsd(model, million);
  assert.equal(both('claude-opus-5-6'), 24);
  assert.equal(both('claude-opus-4-1'), 30);
  assert.equal(both('claude-sonnet-5-6'), 12);
  assert.equal(both('claude-haiku-5-5'), 0.6);
  assert.equal(both('claude-fable-5-2'), 48);
  assert.equal(both('something else'), 0);
  assert.equal(Usage.priceUsd('claude-opus-5-6', { cache_read_input_tokens: 1e6 }), 0.2);
  assert.equal(Usage.priceUsd('claude-opus-5-6', { cache_creation_input_tokens: 1e6 }), 5);
  assert.equal(Usage.priceUsd(), 0);
});

test('where work came from is read from its first words', () => {
  assert.equal(Usage.sourceOf('Hello', true), 'automation');
  assert.equal(Usage.sourceOf('[Task from your fellow Bot Brok] x', false), 'agent');
  assert.equal(Usage.sourceOf('[Brok reflection] x', false), 'other');
  assert.equal(Usage.sourceOf('[Brok handover] x', false), 'other');
  assert.equal(Usage.sourceOf('[Brok system] You were just created', false), 'other');
  assert.equal(Usage.sourceOf('Hello', false), 'user');
});

test('a row is stored rounded, and rows older than 90 days go', () => {
  db.usage = [
    spent('nova', 1, { at: Date.now() - 91 * DAY }),
    spent('nova', 1, { at: Date.now() - 89 * DAY }),
  ];
  Usage.record({ agentId: 'nova', source: 'user', costUsd: 0.12345678, ok: true });
  assert.equal(db.usage.length, 2);
  const { at, ...row } = db.usage[1];
  assert.ok(Date.now() - at < 1000);
  assert.deepEqual(row, { agentId: 'nova', source: 'user', costUsd: 0.123457, ok: true });
});

test('a day far above normal is told once', () => {
  const record = costUsd => Usage.record({ agentId: 'nova', source: 'user', costUsd });
  record(4);
  assert.equal(alerts.length, 0);
  record(2);
  record(9);
  assert.deepEqual(alerts, [['nova', 'Nova', 6, 0]]);
  delete db.agents.nova.spikeAlertDay;
  db.usage = [spent('nova', 4, { at: Date.now() - 2 * DAY }), spent('nova', 2, { at: Date.now() - 3 * DAY })];
  record(8);
  assert.equal(alerts.length, 1);
  record(2);
  assert.deepEqual(alerts[1], ['nova', 'Nova', 10, 3]);
  delete db.agents.nova.spikeAlertDay;
  Config.set({ spikeOff: true });
  record(50);
  assert.equal(alerts.length, 2);
  Config.set({ spikeOff: false });
});

test('days are added up by Bot and by source', () => {
  db.usage = [
    spent('nova', 1, { input: 5, output: 6, cacheRead: 7, cacheWrite: 8 }),
    spent('nova', 2, { source: 'automation' }),
    spent('brok', 3, { at: Date.now() - DAY }),
    spent('brok', 9, { at: Date.now() - 40 * DAY }),
  ];
  const days = Usage.summary(7);
  assert.equal(days.length, 7);
  const { day, ...today } = days.at(-1);
  assert.equal(day % DAY, 0);
  assert.deepEqual(today, {
    bots: { nova: 3 },
    botRuns: { nova: 2 },
    sources: { user: 1, automation: 2 },
    runs: 2,
    tokens: 26,
  });
  assert.deepEqual(days.at(-2).bots, { brok: 3 });
  const { billedCents } = Usage.breakdown(30);
  assert.deepEqual(
    billedCents.byBot.map(({ botId, cents }) => [botId, cents]),
    [
      ['nova', 300n],
      ['brok', 300n],
    ],
  );
  assert.deepEqual(
    billedCents.bySource.map(({ source, cents }) => [source, cents]),
    [
      [1, 100n],
      [2, 200n],
      [1, 300n],
    ],
  );
  assert.equal(billedCents.periodEndMs - billedCents.periodStartMs, BigInt(30 * DAY));
});

test('a routine run finds what it cost', () => {
  const finishedAt = Date.now() - 5000;
  db.usage = [spent('nova', 1.5, { source: 'automation', at: finishedAt + 900 }), spent('nova', 9)];
  assert.equal(Usage.runCost('nova', { finishedAt }), 1.5);
  assert.equal(Usage.runCost('nova', { finishedAt: finishedAt - 60_000 }), 0);
  assert.equal(Usage.runCost('nova', {}), 0);
});

test('old work is read from the logs of Claude Code, once', () => {
  Config.set({ claudeConfigDir: path.join(sandbox.folder, 'claude') });
  const bot = path.join(sandbox.folder, 'bots/nova').replace(/[^a-zA-Z0-9]/g, '-');
  const folder = path.join(sandbox.folder, 'claude/projects', bot);
  fs.mkdirSync(folder, { recursive: true });
  const answer = (id, seconds) => ({
    type: 'assistant',
    timestamp: `2026-12-01T10:00:${seconds}Z`,
    message: { id, model: 'claude-opus-5-6', usage: { input_tokens: 1000, output_tokens: 2000 } },
  });
  const lines = [
    { type: 'user', timestamp: '2026-12-01T10:00:00Z', message: { content: '[Brok routine] News' } },
    answer('one', '05'),
    answer('one', '06'),
    { type: 'user', message: { content: [{ type: 'tool_result' }] } },
    answer('two', '20'),
    { type: 'user', timestamp: '2026-12-01T09:00:00Z', message: { content: [{ type: 'text', text: 'Hi' }] } },
    answer('three', '30'),
    { type: 'user', timestamp: '2026-12-01T11:00:00Z', message: { content: 'No answer' } },
  ];
  fs.writeFileSync(
    path.join(folder, 'a.jsonl'),
    `${lines.map(line => JSON.stringify(line)).join('\n')}\nbroken`,
  );
  delete db.usage;
  assert.equal(Usage.backfill(), 2);
  assert.deepEqual(db.usage, [
    {
      at: Date.parse('2026-12-01T09:00:00Z'),
      agentId: 'nova',
      source: 'user',
      costUsd: 0.044,
      input: 1000,
      cacheRead: 0,
      cacheWrite: 0,
      output: 2000,
      ms: 3630_000,
      ok: true,
      backfilled: true,
    },
    {
      at: Date.parse('2026-12-01T10:00:00Z'),
      agentId: 'nova',
      source: 'automation',
      costUsd: 0.088,
      input: 2000,
      cacheRead: 0,
      cacheWrite: 0,
      output: 4000,
      ms: 20_000,
      ok: true,
      backfilled: true,
    },
  ]);
  assert.equal(db.usageBackfilled, true);
  assert.equal(Usage.backfill(), 0);
  assert.equal(db.usage.length, 2);
  Config.set({ claudeConfigDir: '' });
});

test('the time a limit ends is read from words', () => {
  const from = new Date(2026, 11, 29, 14, 30).getTime();
  const read = text => Usage.parseReset(text, from);
  const at = (...parts) => new Date(...parts).getTime();
  assert.equal(read('resets 9pm'), at(2026, 11, 29, 21));
  assert.equal(read('resets 9:15 am'), at(2026, 11, 30, 9, 15));
  assert.equal(read('resets 2pm'), at(2026, 11, 29, 14));
  assert.equal(read('resets Dec 30 at 9am'), at(2026, 11, 30, 9));
  assert.equal(read('resets Jan 2, 12am'), at(2027, 0, 2));
  assert.equal(read('resets Foo 2, 9am'), 0);
  assert.equal(read('soon'), 0);
  assert.equal(read(undefined), 0);
});

test('the week of the plan holds only what the plan paid', async () => {
  db.usage = [
    spent('nova', 1),
    spent('nova', 2, { account: 'default', via: 'plan' }),
    spent('nova', 4, { via: 'key' }),
    spent('nova', 8, { account: 'api' }),
  ];
  const week = await Usage.week();
  assert.deepEqual([week.weekly.percent, week.weekly.resets], [40, 'Dec 30 at 9am']);
  assert.deepEqual([week.session.percent, week.session.resets], [14, '9pm']);
  assert.equal(week.start, week.weekly.resetAt - 7 * DAY);
  assert.equal(week.stepMs, 2 * 3600_000);
  if (week.bots.nova) {
    assert.equal(week.bots.nova.length, 84);
    assert.equal(
      week.bots.nova.reduce((sum, value) => sum + value, 0),
      3,
    );
  }
});
