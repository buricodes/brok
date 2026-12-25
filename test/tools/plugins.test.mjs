import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok } from '../helpers/brok.mjs';
import { FAKE_CLAUDE, saved, toolsOf } from '../helpers/bot-tools.mjs';
import { useRecording } from '../helpers/recording.mjs';

const same = useRecording(path.join(import.meta.dirname, 'plugins.json'));
const PASTED = {
  'a link': 'https://mcp.northwind.example/v1',
  'a link in a sentence': 'please add https://mcp.northwind.example',
  'a command': 'npx -y @modelcontextprotocol/server-github@latest',
  'a command with a key': 'API_KEY=abc123 uvx weather-mcp-server --units "metric system"',
  'a docker image': 'docker run -i --rm ghcr.io/northwind/shop-mcp:2',
  'a company package': 'npx @northwind/mcp',
  'claude mcp add': "claude mcp add -s user -e TOKEN=a=b tides -- node 'my server.js' --port 1",
  'claude mcp add for a link':
    'claude mcp add --transport=sse -H "Authorization: Bearer x1y2z3" Tides https://tides.example/sse',
  'claude mcp add with nothing': 'claude mcp add tides',
  'claude mcp add-json': `claude mcp add-json -s Tides '{"command":"tides","args":[1]}'`,
  'one server as JSON': '{"command":"npx","args":["-y","notes-mcp"]}',
  'several as JSON': '{"mcpServers":{"One":{"url":"https://one.example"},"Brok":{"command":"two"}}}',
  'servers as JSON': '{"servers":{"three":{"type":"sse","url":"https://three.example"}}}',
  'a key that is missing': '{"mcpServers":{"four":{"command":"four","env":{"KEY":"<your key>","OK":"1"}}}}',
  'a header that is missing':
    '{"mcpServers":{"five":{"url":"https://five.example","headers":{"Authorization":"Bearer ${TOKEN}"}}}}',
  'a server without anything': '{"mcpServers":{"six":{}}}',
  'a wrong link': '{"url":"ftp://six.example"}',
  'no words': '  ',
  'only keys': 'A=1',
  'lines that go on': 'npx \\\n  long-server \\\n  --fast',
};
let brok;

before(async () => {
  brok = await startBrok(9636, undefined, { BROK_CLAUDE: FAKE_CLAUDE });
});
after(() => brok?.stop());

const post = async (name, body) => (await brok.post(`/brok/plugins/${name}`, body)).json();
const list = async () => (await (await brok.get('/brok/plugins')).json()).servers;
const stored = () =>
  JSON.parse(fs.readFileSync(path.join(process.env.BROK_DATA, 'config.json'), 'utf8')).mcpServers;
const withoutTimes = servers =>
  Object.fromEntries(
    Object.entries(servers || {}).map(([name, { addedAt, ...server }]) => {
      if (addedAt) assert.equal(typeof addedAt, 'number');
      return [name, server];
    }),
  );
const clear = async () => {
  for (const { name } of await list()) await post('remove', { name });
};

for (const [what, text] of Object.entries(PASTED))
  test(`pasting ${what}`, async () => {
    await clear();
    const answer = await post('add', { text });
    same(what, { answer, stored: withoutTimes(stored()), shown: await list() });
  });

test('missing keys are asked for and then filled in', async () => {
  await clear();
  const text = PASTED['a header that is missing'];
  assert.deepEqual(await post('add', { text }), { needs: ['Authorization'], name: 'five' });
  assert.deepEqual(await post('add', { text, values: { Authorization: 'secret-9' } }), { added: ['five'] });
  assert.equal(stored().five.headers.Authorization, 'Bearer secret-9');
  assert.equal((await list())[0].headers.Authorization, '•••t-9');
});

test('a server can be kept to some Bots or switched off', async () => {
  await clear();
  await post('add', { text: PASTED['several as JSON'] });
  await post('set', { name: 'one', bots: ['nova', 'gone'] });
  await post('set', { name: 'brok-mcp', enabled: 0 });
  assert.deepEqual(await post('set', { name: 'gone', enabled: true }), { error: 'No such server' });
  same('changed servers', await list());
  await post('add', { text: PASTED['several as JSON'] });
  same('added again', await list());
});

test('a Bot gets only its own servers, and commands know where programs are', async () => {
  await clear();
  await post('add', { text: PASTED['several as JSON'] });
  await post('add', { text: PASTED['a command with a key'] });
  await post('set', { name: 'one', bots: ['brok'] });
  await toolsOf(brok, 'nova');
  const { given } = JSON.parse(
    fs
      .readFileSync(process.env.FAKE_CLAUDE_LOG, 'utf8')
      .split('\n')
      .find(line => line.includes('mcpServers')),
  );
  const { mcpServers } = JSON.parse(given[given.indexOf('--mcp-config') + 1]);
  assert.equal(mcpServers.one, undefined);
  assert.deepEqual(Object.keys(mcpServers).slice(-2), ['brok-mcp', 'weather']);
  const { PATH, ...env } = mcpServers.weather.env;
  assert.deepEqual(env, { API_KEY: 'abc123' });
  assert.ok(PATH.endsWith(process.env.PATH));
  assert.ok(PATH.includes('/opt/homebrew/bin:/usr/local/bin:'));
  assert.equal(mcpServers.weather.enabled, undefined);
  assert.equal(mcpServers.weather.addedAt, undefined);
});

test('tools can be kept from a Bot', async () => {
  const set = blockedTools => brok.post('/brok/bots/set', { id: 'nova', blockedTools });
  const ofNova = async check => {
    for (let tries = 0; tries < 40 && !check(saved().agents.nova.blockedTools); tries++)
      await new Promise(resolve => setTimeout(resolve, 50));
    return saved().agents.nova.blockedTools;
  };
  await set('Bash, Write  Bash');
  assert.deepEqual(await ofNova(Boolean), ['Bash', 'Write']);
  await set([]);
  assert.equal(await ofNova(tools => !tools), undefined);
});

test('the terminal commands are made once', async () => {
  const { cli, mcp, onPath, bots, keys } = await (await brok.get('/brok/plugins')).json();
  assert.equal(path.basename(cli), 'brok');
  assert.equal(path.basename(mcp), 'brok-mcp');
  assert.equal(onPath, false);
  assert.deepEqual(
    bots.map(({ id }) => id),
    ['brok', 'nova'],
  );
  assert.equal(keys.team, false);
  assert.match(
    fs.readFileSync(cli, 'utf8'),
    /^#!\/bin\/sh\nELECTRON_RUN_AS_NODE=1 exec ".+" ".+cli\.mjs" "\$@"\n$/,
  );
  assert.equal(fs.statSync(cli).mode & 0o777, 0o755);
  const local = path.join(process.env.HOME, '.local/bin');
  fs.mkdirSync(local, { recursive: true });
  assert.equal((await (await brok.get('/brok/plugins')).json()).onPath, true);
  assert.equal(fs.readlinkSync(path.join(local, 'brok')), cli);
});

test('keys for the team and for one Bot', async () => {
  const { key } = await post('team-key');
  assert.match(key, /^brok_team_/);
  assert.match((await post('bot-key', { id: 'nova' })).key, /^brok_bot_/);
  assert.deepEqual(await post('bot-key', { id: 'gone' }), { error: 'No such Bot' });
  const keys = async () => (await (await brok.get('/brok/plugins')).json()).keys;
  assert.deepEqual([(await keys()).team, (await keys()).bots], [true, ['nova']]);
  await post('team-key-clear');
  await post('bot-key-clear', { id: 'nova' });
  assert.deepEqual([(await keys()).team, (await keys()).bots], [false, []]);
});
