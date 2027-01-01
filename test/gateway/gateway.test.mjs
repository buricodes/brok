import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { until } from '../helpers/talk.mjs';

const FAKE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../helpers/fake-claude.mjs');
const PORT = 9774;
const TEAM_KEY = 'made up team key';
const NOVA_KEY = 'made up key for nova';
const HOOK_KEY = 'made up hook key';
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const routine = (id, more) => ({
  id,
  name: id,
  agentId: 'nova',
  prompt: 'scene:hello',
  schedule: '@webhook',
  hookHash: sha(HOOK_KEY),
  isEnabled: true,
  runs: [],
  ...more,
});

let brok;
before(async () => {
  const database = structuredClone(TEAM);
  database.agents.rest = { id: 'rest', name: 'Rest', kind: 1 };
  database.transcripts.rest = [];
  database.control = { pausedAll: false, paused: { rest: 1 }, caps: { day: 0, month: 0 }, botCaps: {} };
  database.apiKeys = { team: sha(TEAM_KEY), bots: { nova: sha(NOVA_KEY) } };
  database.routines = { on: routine('on'), off: routine('off', { isEnabled: false }) };
  brok = await startBrok(PORT, database, { BROK_CLAUDE: FAKE });
});
after(() => brok.stop());

async function ask(address, { key, method = 'GET', body, headers } = {}) {
  const response = await fetch(`http://127.0.0.1:${PORT + 1}${address}`, {
    method,
    body: typeof body === 'object' ? JSON.stringify(body) : body,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(key ? { authorization: `Bearer ${key}` } : {}),
      ...headers,
    },
  });
  return [response.status, await response.json().catch(() => null)];
}

test('it says it is there without a key, and nothing else', async () => {
  assert.deepEqual(await ask('/health'), [200, { ok: true }]);
  assert.deepEqual(await ask('/bots'), [401, { error: 'unauthorised' }]);
  assert.deepEqual(await ask('/bots', { key: 'wrong' }), [401, { error: 'unauthorised' }]);
});

test('the team key sees every Bot, the key of a Bot only that one', async () => {
  const [, everyone] = await ask('/bots', { key: TEAM_KEY });
  assert.deepEqual(everyone.bots.map(bot => bot.name).sort(), ['Brok', 'Launch', 'Nova', 'Rest']);
  const nova = {
    id: 'nova',
    name: 'Nova',
    purpose: 'Finds the news',
    room: false,
    busy: false,
    paused: false,
    main: false,
  };
  assert.deepEqual(await ask('/bots', { key: NOVA_KEY }), [200, { bots: [nova] }]);
  assert.deepEqual(await ask(`/bots/NOVA?key=${encodeURIComponent(NOVA_KEY)}`), [200, nova]);
  assert.deepEqual(await ask('/bots/brok', { key: NOVA_KEY }), [404, { error: 'No such Bot' }]);
  assert.deepEqual(await ask('/bots/nobody', { key: TEAM_KEY }), [
    404,
    { error: 'There is no Bot called nobody. The team has: Brok, Nova, Launch, Rest' },
  ]);
});

test('messages can be read and searched', async () => {
  const [, all] = await ask('/bots/Brok/messages', { key: TEAM_KEY });
  assert.deepEqual(
    all.messages.map(message => [message.role, message.text]),
    [
      ['user', 'Hello Brok'],
      ['assistant', 'Hello **Sam**'],
    ],
  );
  const [, found] = await ask('/bots/Brok/messages?q=sam&limit=1', { key: TEAM_KEY });
  assert.equal(found.messages.length, 1);
});

test('a message gets the answer of the Bot back', async () => {
  const asked = { key: NOVA_KEY, method: 'POST', body: { text: 'scene:hello' } };
  assert.deepEqual(await ask('/bots/nova/messages', asked), [
    200,
    { bot: 'Nova', ok: true, reply: 'Hello from Nova' },
  ]);
  const [, chat] = await ask('/bots/nova/messages', { key: NOVA_KEY });
  assert.equal(chat.messages[0].from, 'an app');
  const quick = { ...asked, body: { text: 'scene:hello', wait: false } };
  assert.deepEqual(await ask('/bots/nova/messages', quick), [202, { queued: true }]);
});

test('two messages at once share the whole answer', async () => {
  const post = text => ask('/bots/nova/messages', { key: TEAM_KEY, method: 'POST', body: { text } });
  const log = () => fs.readFileSync(process.env.FAKE_CLAUDE_LOG, 'utf8');
  const slow = post('scene:slow');
  await until(() => /"heard":.*scene:slow/.test(log()), 'the first message was heard');
  const [[, first], [, second]] = await Promise.all([slow, post('scene:hello')]);
  assert.match(first.reply, /The slow job is over/);
  assert.match(first.reply, /Hello from Nova/);
  assert.match(second.reply, /Hello from Nova/);
});

test('the team key speaks for the user, the key of a Bot does not', async () => {
  const heard = () => fs.readFileSync(process.env.FAKE_CLAUDE_LOG, 'utf8').trim().split('\n').at(-1);
  const post = key => ask('/bots/nova/messages', { key, method: 'POST', body: { text: 'scene:hello' } });
  await post(TEAM_KEY);
  assert.match(heard(), /the user connected to their team themselves/);
  assert.match(heard(), /ask the user in this chat first/);
  await post(NOVA_KEY);
  assert.match(heard(), /outside the app/);
  assert.doesNotMatch(heard(), /the user connected/);
});

test('messages that cannot be sent say why', async () => {
  const post = (address, body) => ask(address, { key: TEAM_KEY, method: 'POST', body });
  assert.deepEqual(await post('/bots/nova/messages', '{no'), [400, { error: 'JSON body needed' }]);
  assert.deepEqual(await post('/bots/nova/messages', {}), [400, { error: 'text is required' }]);
  assert.deepEqual(await post('/bots/rest/messages', { text: 'hi' }), [409, { error: 'Rest is paused' }]);
  assert.equal((await post('/bots/nova/messages', { text: 'x'.repeat(300_000) }).catch(() => [413]))[0], 413);
});

test('only the team key can stop a Bot', async () => {
  const stop = key => ask('/bots/nova/interrupt', { key, method: 'POST' });
  assert.deepEqual(await stop(NOVA_KEY), [403, { error: 'team key needed' }]);
  assert.deepEqual(await stop(TEAM_KEY), [200, { ok: true }]);
  assert.deepEqual(await ask('/bots/nova/interrupt', { key: TEAM_KEY }), [404, { error: 'not found' }]);
  assert.deepEqual(await ask('/else', { key: TEAM_KEY }), [404, { error: 'not found' }]);
});

test('a web link starts its routine only with its own key', async () => {
  const call = (id, key, method = 'POST') => ask(`/hooks/${id}`, { key, method });
  assert.deepEqual(await call('on', HOOK_KEY, 'GET'), [405, { error: 'POST only' }]);
  assert.deepEqual(await call('on', TEAM_KEY), [404, { error: 'not found' }]);
  assert.deepEqual(await call('off', HOOK_KEY), [409, { error: 'paused' }]);
  assert.deepEqual(await call('on', HOOK_KEY), [202, { queued: true }]);
});

test('a page from another website is refused', async () => {
  const [status] = await ask('/health', { headers: { origin: 'https://evil.example' } });
  assert.equal(status, 403);
});
