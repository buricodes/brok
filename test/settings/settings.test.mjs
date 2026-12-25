import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { startFakeModel } from '../helpers/fake-model.mjs';
import { GOOD_KEY, startFakeInternet } from '../helpers/fake-internet.mjs';

let brok;
let internet;
let server;
const answerOf = async response => ({ status: response.status, body: await response.json() });
const post = async (address, body) => answerOf(await brok.post(address, body));
const call = (op, body) => post(`/brok/app/${op}`, body);
const config = () => JSON.parse(fs.readFileSync(path.join(process.env.BROK_DATA, 'config.json'), 'utf8'));
const spent = (costUsd, more) => ({ at: Date.now(), agentId: 'nova', source: 'user', costUsd, ...more });

before(async () => {
  internet = await startFakeInternet(9706);
  server = await startFakeModel(9707);
  const usage = [
    spent(1.004),
    spent(2, { agentId: 'brok' }),
    spent(3, { via: 'local' }),
    spent(4, { account: 'api', provider: 'openai' }),
    spent(5, { via: 'key' }),
  ];
  brok = await startBrok(9708, { ...structuredClone(TEAM), usage, usageBackfilled: true }, internet.settings);
});
after(async () => {
  await brok.stop();
  internet.stop();
  server.stop();
});

test('only known settings are saved, and empty ones are left alone', async () => {
  const { body } = await post('/brok/config', {
    maxParallel: 3,
    macSpeed: 'fast',
    macRules: `  Be kind ${'x'.repeat(3000)}`,
    claudeConfigDir: '/somewhere/else',
    apiModel: '',
    deepgramVoice: null,
  });
  assert.equal(body.maxParallel, 3);
  assert.equal(body.mac.speed, 'fast');
  assert.equal(body.mac.rules.length, 2000);
  assert.ok(body.mac.rules.startsWith('Be kind'));
  const saved = config();
  for (const name of ['claudeConfigDir', 'apiModel', 'deepgramVoice'])
    assert.equal(name in saved, false, name);
  await post('/brok/config', { macRules: '' });
  assert.equal(config().macRules, '');
});

test('the status says how things are', async () => {
  const { body } = await answerOf(await brok.get('/brok/status'));
  assert.equal(body.mode, 'claude');
  assert.equal(body.setupDone, true);
  assert.equal(body.box.enabled, false);
});

test('spending is shown for 7, 30 or 90 days', async () => {
  const days = async query => (await answerOf(await brok.get(`/brok/usage-data${query}`))).body;
  assert.equal((await days('?days=7')).days.length, 7);
  assert.equal((await days('?days=12')).days.length, 30);
  const { bots, main } = await days('');
  assert.equal(main, 'brok');
  assert.deepEqual(bots, [
    { id: 'brok', name: 'Brok', color: '', shape: '', order: 0 },
    { id: 'nova', name: 'Nova', color: '', shape: '', order: 1 },
  ]);
});

test('what was paid is split by who paid', async () => {
  const { body } = await call('usage-paid');
  assert.deepEqual(body, {
    paid: [
      { id: 'plan', usd: 3, bots: ['nova', 'brok'] },
      { id: 'local', usd: 3, bots: ['nova'] },
      { id: 'key:openai', usd: 4, bots: ['nova'] },
      { id: 'key:anthropic', usd: 5, bots: ['nova'] },
    ],
    spike: true,
  });
  await call('spike', { on: false });
  assert.equal((await call('usage-paid')).body.spike, false);
  assert.equal(config().spikeOff, true);
});

test('models of a server can be asked for', async () => {
  const { body } = await post('/brok/models', { provider: 'custom', baseUrl: server.url });
  assert.deepEqual(body, { models: ['small-model'] });
  const wrong = await post('/brok/models', { provider: 'groq', key: 'wrong' });
  assert.deepEqual(wrong, { status: 400, body: { error: 'Groq said 401: bad key' } });
});

test('the models page can be read and changed', async () => {
  const { body } = await call('models');
  assert.equal(body.defaultModel, 'opus');
  assert.deepEqual((await call('model-default', { model: 'haiku' })).body, { ok: true });
  assert.equal(config().botModel, 'haiku');
  assert.deepEqual((await call('model-default', { model: 'other' })).body, { error: 'Unknown model' });
  const chosen = await call('model-choose', { agentId: 'nova', brain: { via: 'cloud', model: 'x' } });
  assert.deepEqual(chosen.body, { error: 'Unknown model' });
  const routines = await call('model-routines', { brain: { via: 'plan', model: 'haiku' } });
  assert.equal(routines.body.routines.name, 'Haiku 5.5');
  assert.deepEqual((await call('plan-out', { how: 'wait' })).body, { how: 'wait', model: '' });
  assert.deepEqual((await call('server-connect', { url: server.url })).body, {
    url: server.url,
    models: ['small-model'],
  });
  assert.deepEqual((await call('ollama-stop')).body, { ok: true });
});

test('thinking with a key needs a key', async () => {
  assert.deepEqual((await call('agent-mode', { mode: 'other' })).body, { error: 'Unknown setting' });
  assert.deepEqual((await call('agent-mode', { mode: 'api' })).body, {
    error: 'Add a key for thinking first.',
  });
  assert.equal(config().agentMode, 'claude');
});

test('keys are checked, shown by their end and removed', async () => {
  const refused = await call('key-add', { key: 'nonsense-key', service: 'groq' });
  assert.deepEqual(refused.body, { error: 'Groq did not accept that key.' });
  assert.deepEqual((await call('key-add', { key: GOOD_KEY, service: 'groq' })).body, { id: 'groq' });
  const groq = (await call('keys')).body.keys.find(service => service.id === 'groq');
  assert.equal(groq.last4, '-key');
  assert.deepEqual((await call('key-models', { id: 'groq' })).body, { models: ['first-model'] });
  assert.deepEqual((await call('key-remove', { id: 'groq' })).body, { removed: 'Groq' });
});

test('preferences are read and changed', async () => {
  const start = (await call('prefs')).body;
  assert.equal(start.sounds, true);
  const changed = (await call('prefs', { sounds: false, styles: { email: 'casual', other: 'loud' } })).body;
  assert.deepEqual(
    [changed.sounds, changed.styles.email, changed.styles.other],
    [false, 'casual', 'very casual'],
  );
});

test('nothing went wrong in the backend', () => assert.deepEqual(brok.problems, []));
