import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useSandbox } from '../helpers/sandbox.mjs';
import { TEAM } from '../helpers/brok.mjs';
import { openModel, startFakeOllama } from '../helpers/fake-ollama.mjs';
import { startFakeModel } from '../helpers/fake-model.mjs';

const KEY = 'sk-ant-made-up-for-this-test-1234';
const PLAN = path.join(path.dirname(fileURLToPath(import.meta.url)), '../helpers/fake-plan.mjs');
const sandbox = useSandbox({ BROK_CLAUDE: PLAN, BROK_OLLAMA: 'http://127.0.0.1:9701' });
const TOOLS = ['completion', 'tools'];
const MODELS = [openModel('qwen3:8b', 5.2e9, TOOLS), openModel('no-tools:1b', 1e9, ['completion'])];
fs.writeFileSync(process.env.BROK_KEYS_FILE, JSON.stringify({ 'Brok Claude Key/key_one': KEY }));
sandbox.writeDatabase({
  ...TEAM,
  apiKeyAccounts: [{ id: 'key_one', label: 'Work', last4: '1234', addedAt: 1 }],
});
const Models = await import('../../backend/src/modules/models/index.ts');
const Config = await import('../../backend/src/config/config.ts');
const { db } = await import('../../backend/src/lib/store.ts');
const KEY_FOLDER = path.join(sandbox.folder, 'claude-accounts/key_one');
fs.mkdirSync(KEY_FOLDER, { recursive: true });

let ollama;
let server;
before(async () => {
  ollama = await startFakeOllama(9701, MODELS);
  server = await startFakeModel(9702);
});
after(() => {
  ollama.stop();
  server.stop();
});

const useKey = key => Config.set({ apiKey: key, apiProvider: 'anthropic', apiModel: 'claude-haiku-5-5' });
const START = {
  agentMode: 'claude',
  apiBaseUrl: '',
  apiKey: '',
  apiModel: '',
  apiProvider: '',
  botModel: '',
  claudeConfigDir: '',
  planOut: '',
  planOutKeyModel: '',
  planOutModel: '',
  routineBrain: null,
  serverKey: '',
  serverModels: [],
  serverUrl: '',
};
beforeEach(() => {
  Config.set(START);
  db.agents.nova = { id: 'nova', name: 'Nova', kind: 1 };
  db.agents.brok = { id: 'brok', name: 'Brok', kind: 1 };
  db.accountLimits = {};
});
const runOut = () => (db.accountLimits.default = { message: 'limit reached', at: Date.now() });

test('without a choice a Bot runs on the plan with the default model', () => {
  assert.deepEqual(Models.choiceOf('nova'), { via: 'plan', model: 'opus', account: 'default' });
  Config.set({ botModel: 'haiku' });
  assert.equal(Models.choiceOf('nova').model, 'haiku');
  db.agents.nova.model = 'sonnet';
  assert.equal(Models.choiceOf('nova').model, 'sonnet');
  db.agents.nova.model = 'unknown';
  assert.equal(Models.choiceOf('nova').model, 'haiku');
});

test('the lead Bot follows the main settings', () => {
  assert.deepEqual(Models.choiceOf('brok'), { via: 'plan', model: 'sonnet' });
  useKey(KEY);
  assert.deepEqual(Models.choiceOf('brok'), { via: 'key', provider: 'anthropic', model: 'claude-haiku-5-5' });
  db.agents.brok.model = 'opus';
  assert.equal(Models.choiceOf('brok').model, 'opus');
  Config.set({ apiProvider: 'ollama', apiModel: 'qwen3:8b' });
  assert.deepEqual(Models.choiceOf('brok'), { via: 'local', model: 'qwen3:8b' });
  Config.set({ apiProvider: 'custom', apiKey: 'x', apiModel: 'own' });
  assert.deepEqual(Models.choiceOf('brok'), { via: 'server', provider: 'custom', model: 'own' });
  Config.set({ apiProvider: 'groq' });
  assert.deepEqual(Models.choiceOf('brok'), { via: 'key', provider: 'groq', model: 'own' });
});

test('a choice of plan never ends up on a key account', async () => {
  Config.set({ claudeConfigDir: KEY_FOLDER });
  assert.deepEqual(Models.choiceOf('nova'), {
    via: 'key',
    provider: 'anthropic',
    model: 'opus',
    account: 'key_one',
  });
  db.agents.nova.brain = { via: 'plan', model: 'sonnet' };
  const onPlan = await Models.resolve('nova');
  assert.deepEqual([onPlan.via, onPlan.account, onPlan.model], ['plan', 'default', 'sonnet']);
  assert.deepEqual(onPlan.env, {});
  db.agents.nova.brain = { via: 'plan', model: 'sonnet', account: 'key_one' };
  assert.equal((await Models.resolve('nova')).account, 'default');
});

test('a key account pays only when the key was chosen', async () => {
  useKey(KEY);
  db.agents.nova.brain = { via: 'key', provider: 'anthropic', model: 'haiku' };
  const run = await Models.resolve('nova');
  assert.deepEqual(run, {
    via: 'key',
    provider: 'anthropic',
    name: 'Haiku 5.5',
    where: 'on a key',
    kind: 'claude',
    lane: 'claude',
    account: 'key_one',
    model: 'haiku',
    env: { CLAUDE_CONFIG_DIR: KEY_FOLDER, ANTHROPIC_API_KEY: KEY },
    standIn: false,
  });
});

test('the lead Bot on a key talks to the service itself', async () => {
  useKey(KEY);
  db.agents.brok.model = 'sonnet';
  const run = await Models.resolve('brok');
  assert.deepEqual(run.brain, {
    apiProvider: 'anthropic',
    apiModel: 'claude-sonnet-5-6',
    apiKey: KEY,
    apiBaseUrl: undefined,
  });
  assert.deepEqual([run.kind, run.lane, run.name], ['api', 'api', 'Sonnet 5.6']);
});

test('another service needs its key', async () => {
  db.agents.nova.brain = { via: 'key', provider: 'groq', model: 'fast' };
  await assert.rejects(Models.resolve('nova'), {
    message: 'The Groq key is missing. Add it in Settings, Accounts and keys.',
  });
});

test('a model on this computer runs Claude Code against Ollama', async () => {
  db.agents.nova.brain = { via: 'local', model: 'qwen3:8b' };
  const run = await Models.resolve('nova');
  assert.deepEqual([run.kind, run.lane, run.slim, run.model], ['claude', 'local', true, 'brok-qwen3-8b']);
  assert.deepEqual(
    [run.env.ANTHROPIC_BASE_URL, run.env.ANTHROPIC_API_KEY, run.env.ANTHROPIC_AUTH_TOKEN],
    ['http://127.0.0.1:9701', '', 'ollama'],
  );
  assert.equal(run.env.CLAUDE_CONFIG_DIR, path.join(sandbox.folder, 'claude-local'));
  await Models.resolve('nova');
  const made = ollama.asked.filter(question => question.address === '/api/create');
  assert.equal(made.length, 1);
  assert.deepEqual([made[0].body.model, made[0].body.from], ['brok-qwen3-8b', 'qwen3:8b']);
  db.agents.brok.brain = { via: 'local', model: 'qwen3:8b' };
  const lead = await Models.resolve('brok');
  assert.deepEqual([lead.kind, lead.lane, lead.brain.apiProvider], ['api', 'api:open', 'ollama']);
});

test('a server model carries the address and the key of the server', async () => {
  Config.set({ serverUrl: 'http://127.0.0.1:9702/v1', serverKey: 'pass' });
  db.agents.nova.brain = { via: 'server', model: 'org/small' };
  const run = await Models.resolve('nova');
  assert.equal(run.name, 'small');
  assert.deepEqual(run.brain, {
    apiProvider: 'custom',
    apiModel: 'org/small',
    apiKey: 'pass',
    apiBaseUrl: 'http://127.0.0.1:9702/v1',
  });
});

test('when the plan runs out Brok waits, or uses what the user picked', async () => {
  assert.equal(Models.covered('nova'), true);
  runOut();
  assert.equal(Models.covered('nova'), false);
  assert.equal((await Models.resolve('nova')).standIn, false);
  Config.set({ planOut: 'local', planOutModel: 'qwen3:8b' });
  assert.equal(Models.covered('nova'), true);
  const local = await Models.resolve('nova');
  assert.deepEqual([local.via, local.standIn], ['local', true]);
  useKey(KEY);
  Config.set({ planOut: 'key', planOutKeyModel: 'haiku' });
  const key = await Models.resolve('nova');
  assert.deepEqual([key.via, key.model, key.account, key.standIn], ['key', 'haiku', 'key_one', true]);
});

test('the key is used once, and never for a routine', async () => {
  assert.throws(() => Models.useKeyOnce('nova'), /Add an Anthropic key first/);
  useKey(KEY);
  Models.useKeyOnce('nova');
  assert.equal((await Models.resolve('nova', { routine: true })).via, 'plan');
  const once = await Models.resolve('nova');
  assert.deepEqual([once.via, once.model, once.standIn], ['key', 'opus', true]);
  assert.equal((await Models.resolve('nova')).via, 'plan');
});

test('routines can have their own model, but not those of the lead Bot', async () => {
  assert.deepEqual(Models.setRoutines({ via: 'plan', model: 'haiku' }).name, 'Haiku 5.5');
  assert.equal((await Models.resolve('nova', { routine: true })).model, 'haiku');
  assert.equal((await Models.resolve('nova')).model, 'opus');
  assert.equal((await Models.resolve('brok', { routine: true })).model, 'sonnet');
  assert.equal(Models.setRoutines(null), null);
});

test('choosing a model is checked before anything is stored', async () => {
  const wrong = [
    [{ via: 'cloud', model: 'x' }, 'Unknown model'],
    [{ via: 'plan', model: 'gpt' }, 'Unknown model'],
    [{ via: 'key', model: 'x', provider: 'groq' }, 'Add a key for that service first.'],
    [{ via: 'server', model: 'x' }, 'Connect the model server first.'],
    [{ via: 'local', model: 'no-tools:1b' }, /cannot use tools/],
    [{ via: 'local', model: 'missing' }, /not on this computer/],
  ];
  for (const [wish, message] of wrong)
    await assert.rejects(Models.choose('nova', wish), typeof message === 'string' ? { message } : message);
  await assert.rejects(Models.choose('nobody', { via: 'plan', model: 'opus' }), { message: 'No such Bot' });
  assert.deepEqual(db.agents.nova, { id: 'nova', name: 'Nova', kind: 1 });
});

test('a choice is stored where each kind of Bot looks for it', async () => {
  const stored = () => {
    const { updatedAtMs, ...agent } = db.agents.nova;
    assert.ok(updatedAtMs);
    return agent;
  };
  const nova = { id: 'nova', name: 'Nova', kind: 1 };
  await Models.choose('nova', { via: 'local', model: 'qwen3:8b' });
  assert.deepEqual(stored(), { ...nova, brain: { via: 'local', model: 'qwen3:8b' } });
  await Models.choose('nova', { via: 'plan', model: 'haiku' });
  assert.deepEqual(stored(), { ...nova, account: undefined, model: 'haiku' });
  useKey(KEY);
  await Models.choose('nova', { via: 'key', provider: 'anthropic', model: 'sonnet' });
  assert.deepEqual(stored(), { ...nova, account: 'key_one', model: 'sonnet' });
  await Models.choose('nova', { via: 'plan', model: 'sonnet' });
  assert.deepEqual(stored(), { ...nova, account: undefined, model: 'sonnet' });
  await Models.choose('brok', { via: 'key', provider: 'anthropic', model: 'claude-opus-5-6' });
  assert.equal(db.agents.brok.model, 'opus');
  assert.equal('brain' in db.agents.brok, false);
  await Models.choose('brok', { via: 'plan', model: 'haiku' });
  assert.deepEqual([db.agents.brok.brain, db.agents.brok.model], [{ via: 'plan', model: 'haiku' }, 'haiku']);
});

test('quick answers stay with Claude where they can', () => {
  assert.equal(Models.quick('nova').via, 'plan');
  assert.equal(Models.quickModel('nova'), 'opus');
  db.agents.nova.brain = { via: 'local', model: 'qwen3:8b' };
  assert.deepEqual(Models.quick('nova'), { via: 'plan' });
  assert.equal(Models.quickModel('nova'), '');
  db.agents.brok.brain = { via: 'local', model: 'qwen3:8b' };
  assert.equal(Models.quick('brok'), null);
  useKey(KEY);
  assert.deepEqual(Models.quick('brok'), { via: 'key', provider: 'anthropic' });
});

test('what happens when the plan is out is checked', async () => {
  await Models.Ollama.look(true);
  assert.throws(() => Models.setPlanOut({ how: 'pray' }), { message: 'Unknown setting' });
  assert.throws(() => Models.setPlanOut({ how: 'key' }), { message: 'Add an Anthropic key first.' });
  assert.throws(() => Models.setPlanOut({ how: 'local', model: 'missing' }), /Download an open model/);
  assert.deepEqual(Models.setPlanOut({ how: 'local' }), { how: 'local', model: 'qwen3:8b' });
  assert.deepEqual(Models.setPlanOut({ how: 'wait' }), { how: 'wait', model: '' });
  assert.equal(Config.get().planOutModel, 'qwen3:8b');
});

test('a server is only connected when it answers', async () => {
  await assert.rejects(Models.connectServer('ftp://x'), { message: /http:\/\/ at the start/ });
  await assert.rejects(Models.connectServer('http://127.0.0.1:1/v1'), /Nothing answered/);
  const connected = await Models.connectServer(' http://127.0.0.1:9702/v1// ', 'pass');
  assert.deepEqual(connected, { url: 'http://127.0.0.1:9702/v1', models: ['small-model'] });
  assert.deepEqual(
    [Config.get().serverUrl, Config.get().serverModels, Config.get().serverKey],
    ['http://127.0.0.1:9702/v1', ['small-model'], 'pass'],
  );
  assert.deepEqual(await Models.connectServer(''), { url: '', models: [] });
  assert.equal(Config.get().serverKey, '');
});

test('everything the Models page shows', async () => {
  db.agents.nova.purpose = 'Finds the news';
  db.agents.nova.faceColor = 'red';
  const { ollama: local, plan, ...page } = await Models.state();
  assert.equal(local.running, true);
  assert.equal(typeof plan.percent, 'number');
  assert.deepEqual(page, {
    claude: true,
    mode: 'claude',
    bots: [
      {
        id: 'brok',
        name: 'Brok',
        purpose: '',
        color: '',
        shape: '',
        main: true,
        brain: {
          via: 'plan',
          model: 'sonnet',
          provider: '',
          account: '',
          name: 'Sonnet 5.6',
          where: 'on your plan',
        },
      },
      {
        id: 'nova',
        name: 'Nova',
        purpose: 'Finds the news',
        color: 'red',
        shape: '',
        main: false,
        brain: {
          via: 'plan',
          model: 'opus',
          provider: '',
          account: 'default',
          name: 'Opus 5.6',
          where: 'on your plan',
        },
      },
    ],
    defaultModel: 'opus',
    found: [],
    routines: null,
    planOut: { how: 'wait', model: '' },
    server: { url: '', models: [] },
    keys: [],
    names: { opus: 'Opus 5.6', sonnet: 'Sonnet 5.6', haiku: 'Haiku 5.5' },
  });
});

test('a Bot that moves to another model hears what it missed', () => {
  const nova = db.agents.nova;
  const said = (role, content, timestampMs) => ({
    kind: 'message',
    entryId: content,
    body: { kind: 'message', role, content, timestampMs },
  });
  db.transcripts.nova = [said('user', 'Old', 10), said('assistant', 'Answer', 20), said('user', 'New', 30)];
  assert.equal(Models.catchUp(nova, 'local', 'New'), 'New');
  assert.equal(nova.lane, 'local');
  nova.laneSeen = { claude: 15 };
  const text = Models.catchUp(nova, 'claude', 'New');
  assert.match(text, /^\[Brok system\] You have moved to another model/);
  assert.match(text, /You \([^)]*\): Answer\n\n\[Brok system\] The new message starts here:\nNew$/);
  assert.ok(!text.includes('Old'));
  Models.markLane(nova, 'claude');
  assert.ok(nova.laneSeen.claude > 15);
});
