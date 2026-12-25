import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { openModel, startFakeOllama } from '../helpers/fake-ollama.mjs';
import { GOOD_KEY, startFakeInternet } from '../helpers/fake-internet.mjs';
import { until } from '../helpers/talk.mjs';

const MAC = process.platform === 'darwin';
const TOOLS = ['completion', 'tools'];
let brok;
let internet;
let ollama;
const call = async (op, body) => (await brok.post(`/brok/app/${op}`, body)).json();
const read = name => JSON.parse(fs.readFileSync(path.join(process.env.BROK_DATA, name), 'utf8'));
const itemOf = async (item, brain) => (await call('welcome', { brain })).items[item];
const jobWhen = (item, brain, check) =>
  until(async () => {
    const now = await itemOf(item, brain);
    return check(now) && now;
  }, `${item} moved on`);

before(async () => {
  internet = await startFakeInternet(9710);
  ollama = await startFakeOllama(9711, [
    openModel('gpt-oss:20b', 13.8e9, TOOLS),
    openModel('qwen3:8b', 5.2e9, TOOLS),
  ]);
  const database = structuredClone(TEAM);
  database.agents = { brok: database.agents.brok };
  const opened = path.join(os.tmpdir(), `brok-opened-${process.pid}`);
  brok = await startBrok(
    9712,
    database,
    { ...internet.settings, BROK_OLLAMA: ollama.url, BROK_OPENED: opened, BROK_MEM_GB: '24' },
    { setupDone: false },
  );
});
after(async () => {
  await brok.stop();
  internet.stop();
  ollama.stop();
  fs.rmSync(process.env.BROK_OPENED, { force: true });
});
const opened = () =>
  fs.existsSync(process.env.BROK_OPENED) ? fs.readFileSync(process.env.BROK_OPENED, 'utf8') : '';

test('the start shows every step and what is ready', async () => {
  const page = await call('welcome');
  assert.deepEqual([page.fresh, page.welcomed, page.brain, page.local], [true, false, 'claude', 14]);
  assert.deepEqual(Object.keys(page.items), [
    'brain',
    'docker',
    'voice',
    ...(MAC ? ['mac'] : []),
    'notes',
    'email',
  ]);
  assert.deepEqual(page.items.voice, {
    ready: false,
    any: false,
    how: '',
    auto: ['Open Deepgram for you', 'Make a key there and paste it here', 'Check that it works'],
    hand: ['Go to console.deepgram.com and make an account', 'Create a key and paste it here'],
    cmd: '',
    note: MAC ? "Kept in your Mac's keychain." : 'Kept on this computer only.',
    none: '',
    cannot: false,
    key: 'Deepgram key',
    address: false,
    job: null,
    after: '',
  });
  assert.deepEqual(
    page.providers.map(provider => provider.id),
    ['anthropic', 'google', 'openai', 'openrouter', 'groq', 'xai'],
  );
  assert.deepEqual(page.about, { folder: null, vaults: [], met: false });
  const { cmd, auto, note } = await itemOf('brain', 'local');
  assert.equal(cmd, 'ollama pull gpt-oss:20b');
  assert.deepEqual(auto, ['Install Ollama', 'Download the model, 14 GB', 'Ask it a first question']);
  assert.match(note, /nothing leaves this/);
});

test('steps that do not exist are refused', async () => {
  assert.equal((await call('welcome-run', { item: 'other' })).error, 'Unknown step');
  assert.match((await call('welcome-run', { item: 'notes' })).error, /Brok cannot do this one here/);
  assert.equal((await call('welcome-save', { item: 'docker' })).error, 'Unknown step');
  assert.equal(
    (await call('welcome-answer', { item: 'voice' })).error,
    'That step is no longer running. Start it again.',
  );
});

test('a key is asked for, a wrong one is explained and a good one is used', async () => {
  const input = { item: 'brain', brain: 'key', provider: 'openrouter' };
  assert.deepEqual(await call('welcome-run', input), { ok: true });
  const { job } = await jobWhen('brain', 'key', item => item.job?.state === 'you');
  assert.deepEqual(job, {
    state: 'you',
    at: 1,
    warn: '',
    error: '',
    done: 0,
    total: 0,
    extra: null,
    ask: { btn: 'Save key', key: 'API key', text: '' },
  });
  assert.equal(opened(), 'https://openrouter.ai/settings/keys\n');
  await call('welcome-answer', { item: 'brain', value: 'wrong' });
  const warned = await jobWhen('brain', 'key', item => item.job?.warn);
  assert.deepEqual([warned.job.state, warned.job.warn], ['you', 'OpenRouter did not accept that key.']);
  await call('welcome-answer', { item: 'brain', value: ` ${GOOD_KEY} ` });
  const done = await jobWhen('brain', 'key', item => item.ready);
  assert.deepEqual([done.job, done.how], [null, 'Using your key']);
  const { apiProvider, apiModel, agentMode } = read('config.json');
  assert.deepEqual([apiProvider, apiModel, agentMode], ['openrouter', 'anthropic/claude-sonnet-5', 'api']);
  await until(() => read('brok-db.json').settings.welcomeBrain === 'key', 'the choice was stored');
});

test('a step can be stopped while it waits', async () => {
  await call('welcome-run', { item: 'voice' });
  await jobWhen('voice', '', item => item.job?.state === 'you');
  await call('welcome-stop', { item: 'voice' });
  assert.equal((await itemOf('voice')).job, null);
});

test('a key can be saved by hand', async () => {
  assert.deepEqual(
    await call('welcome-save', { item: 'brain', brain: 'key', provider: 'groq', value: GOOD_KEY }),
    {
      ok: true,
    },
  );
  assert.equal(read('config.json').apiModel, 'first-model');
});

test('a model that is already here is only tried and used', async () => {
  await call('welcome-run', { item: 'brain', brain: 'local' });
  const done = await jobWhen('brain', 'local', item => item.ready);
  assert.match(done.how, /^gpt-oss:20b on this/);
  assert.deepEqual(
    ollama.asked.filter(({ address }) => /create|generate|pull/.test(address)).map(({ address }) => address),
    ['/api/create', '/api/generate'],
  );
  const { apiProvider, apiModel } = read('config.json');
  assert.deepEqual([apiProvider, apiModel], ['ollama', 'gpt-oss:20b']);
});

test('email addresses are checked before anything is opened', async () => {
  await call('welcome-run', { item: 'email' });
  const { job, auto } = await jobWhen('email', '', item => item.job?.state === 'you');
  assert.deepEqual(job.ask, { btn: 'Next', key: '', text: 'Email address' });
  assert.equal(auto.length, 4);
  await call('welcome-answer', { item: 'email', value: 'nonsense' });
  const warned = await jobWhen('email', '', item => item.job?.warn);
  assert.equal(warned.job.warn, 'That does not look like an email address.');
  await call('welcome-stop', { item: 'email' });
});

test('looking again uses a model that is here', async () => {
  await brok.post('/brok/config', { apiModel: 'other' });
  const page = await call('welcome-check', { item: 'brain', brain: 'local' });
  assert.equal(page.items.brain.how, `gpt-oss:20b on this ${MAC ? 'Mac' : 'computer'}`);
});

test('what is left, meeting the user and the end are remembered', async () => {
  assert.ok((await call('welcome-left')).left.includes('notes'));
  assert.deepEqual(await call('welcome-met'), { ok: true });
  assert.ok(!(await call('welcome-left')).left.includes('notes'));
  assert.equal((await itemOf('notes')).how, 'Brok asks you in the chat');
  assert.deepEqual(await call('welcome-notch', { on: true }), { shown: false });
  assert.deepEqual(await call('welcome-done'), { ok: true });
  const page = await call('welcome');
  assert.deepEqual([page.fresh, page.welcomed], [false, true]);
  assert.equal(read('config.json').setupDone, true);
});

test('nothing went wrong in the backend', () => assert.deepEqual(brok.problems, []));
