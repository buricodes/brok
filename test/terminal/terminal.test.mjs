import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

const BACKEND = path.resolve(import.meta.dirname, '../../backend');
const HELP_LENGTH = 701;
const TOOLS_LENGTH = 1340;
const BOTS = [
  { name: 'Nova', main: true, busy: true, purpose: 'Leads' },
  { name: 'Garden', room: true, paused: true },
];
const asked = [];
let server;
let address;

const ANSWERS = {
  'GET /bots': { bots: BOTS },
  'POST /bots/Nova/messages': { ok: true, reply: 'Nine pots.' },
  'POST /bots/Later/messages': { queued: true },
  'POST /bots/Slow/messages': { timedOut: true },
  'POST /bots/Broken/messages': { ok: false, reply: '' },
  'GET /bots/Nova/messages': {
    messages: [
      { role: 'user', text: 'How many?' },
      { from: 'Nova', role: 'assistant', text: 'Nine.' },
    ],
  },
  'GET /bots/Quiet/messages': { messages: [] },
  'POST /bots/Nova/interrupt': { ok: true },
  'POST /brok/plugins/export': { file: '/teams/pots/team.md' },
  'POST /brok/plugins/import-preview': {
    name: 'Pots',
    bots: [{ name: 'Fern' }, { name: 'Moss', skip: 'no job' }],
  },
  'POST /brok/plugins/import': { team: 'Pots', bots: [] },
};

before(async () => {
  server = http.createServer(async (req, res) => {
    let body = '';
    for await (const part of req) body += part;
    const name = `${req.method} ${req.url.split('?')[0]}`;
    asked.push({
      name,
      url: req.url,
      key: req.headers.authorization,
      windowKey: req.headers['x-brok-key'],
      body: body && JSON.parse(body),
    });
    if (name === 'POST /bots/Paused/messages') res.statusCode = 409;
    const answer = res.statusCode === 409 ? { error: 'Paused is paused' } : ANSWERS[name];
    if (!answer) res.statusCode = 404;
    res.end(JSON.stringify(answer || { error: 'No such Bot' }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  address = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

function run(file, words, { input = '', env = {} } = {}) {
  const child = spawn(process.execPath, ['--no-warnings', path.join(BACKEND, file), ...words], {
    env: {
      PATH: process.env.PATH,
      HOME: '/nowhere',
      BROK_GATEWAY: address,
      BROK_SERVER: address,
      BROK_KEY: 'made-up-key',
      ...env,
    },
  });
  let out = '';
  let error = '';
  child.stdout.on('data', part => (out += part));
  child.stderr.on('data', part => (error += part));
  child.stdin.end(input);
  return new Promise(resolve => child.on('close', code => resolve({ code, out, error })));
}
const brok = (...words) => run('cli.mjs', words);

test('the list of Bots', async () => {
  const { code, out } = await brok('bots');
  assert.equal(code, 0);
  assert.equal(out, 'Nova (lead), working: Leads\nGarden (room), paused\n');
  assert.equal(asked.at(-1).key, 'Bearer made-up-key');
  assert.deepEqual(JSON.parse((await brok('bots', '--json')).out), { bots: BOTS });
});

test('asking a Bot', async () => {
  assert.equal((await brok('ask', 'Nova', 'how', 'many?', '--from', 'Cron')).out, 'Nine pots.\n');
  assert.deepEqual(asked.at(-1).body, { text: 'how many?', wait: true, timeoutSec: 600, from: 'Cron' });
  assert.equal((await run('cli.mjs', ['ask', 'Nova'], { input: 'from a pipe' })).out, 'Nine pots.\n');
  assert.equal(asked.at(-1).body.text, 'from a pipe');
  assert.equal((await brok('ask', 'Later', 'hi', '--no-wait', '--timeout', '5')).out, 'Sent.\n');
  assert.deepEqual(asked.at(-1).body, { text: 'hi', wait: false, timeoutSec: 5 });
  assert.equal((await brok('ask', 'Slow', 'hi')).out, 'Still working; check later with brok history.\n');
  assert.deepEqual(await brok('ask', 'Broken', 'hi'), { code: 1, out: '(no reply)\n', error: '' });
});

test('history, stop and teams', async () => {
  assert.equal(
    (await brok('history', 'Nova', '--limit', '3', '--q', 'pots')).out,
    '[user] How many?\n\n[Nova] Nine.\n',
  );
  assert.equal(asked.at(-1).url, '/bots/Nova/messages?limit=3&q=pots');
  assert.equal((await brok('stop', 'Nova')).out, 'Stopped.\n');
  assert.equal(
    (await brok('team', 'export', 'My', 'pots', '--bots', 'a,b')).out,
    'Saved /teams/pots/team.md\n',
  );
  assert.deepEqual(asked.at(-1).body, { name: 'My pots', bots: ['a', 'b'] });
  assert.equal(
    (await brok('team', 'import', 'https://example.test/t')).out,
    'Pots\n- Fern\n- Moss (skipped: no job)\nRun again with --yes to add it.\n',
  );
  assert.equal((await brok('team', 'import', '/tmp/t', '--yes')).out, 'Added Pots: no new Bots\n');
  assert.deepEqual(asked.at(-1).body, { source: '/tmp/t' });
});

test('what goes wrong has its own words and code', async () => {
  const wrong = async (code, error, ...words) =>
    assert.deepEqual(await brok(...words), { code, out: '', error: `brok: ${error}\n` });
  await wrong(4, 'Paused is paused', 'ask', 'Paused', 'hi');
  await wrong(1, 'No such Bot', 'stop', 'Nobody');
  await wrong(1, 'usage: brok ask <bot> <message>', 'ask');
  await wrong(1, 'usage: brok history <bot>', 'history');
  await wrong(1, 'usage: brok stop <bot>', 'stop');
  await wrong(1, 'usage: brok team import <link|folder>', 'team', 'import');
  await wrong(1, 'unknown command dance. Try brok help.', 'dance');
  assert.deepEqual(await brok('dance', '--json'), {
    code: 1,
    out: '{"error":"unknown command dance. Try brok help."}\n',
    error: '',
  });
  const noKey = { BROK_KEY: '', BROK_KEY_FILE: '/nowhere/key' };
  assert.equal((await run('cli.mjs', ['bots'], { env: noKey })).code, 2);
  const closed = await run('cli.mjs', ['bots'], { env: { BROK_GATEWAY: 'http://127.0.0.1:1' } });
  assert.deepEqual(closed, { code: 3, out: '', error: 'brok: Brok is not running.\n' });
});

test('help is shown for help, for nothing and for --help', async () => {
  const shown = await brok();
  assert.equal(shown.code, 0);
  assert.match(shown.out, /^brok: talk to your Brok team from a terminal or a script\n/);
  assert.match(shown.out, /4 Bot paused or over its limit\.\n$/);
  assert.equal(shown.out.length, HELP_LENGTH);
  assert.deepEqual(await brok('help'), shown);
  assert.deepEqual(await brok('bots', '--help'), shown);
});

test('another assistant can use the team', async () => {
  const messages = [
    { id: 1, method: 'initialize', params: { protocolVersion: '2025-01-01' } },
    { method: 'notifications/initialized' },
    { id: 2, method: 'ping' },
    { id: 3, method: 'tools/list' },
    { id: 9, method: 'dance' },
    { id: 10, method: 'tools/call', params: { name: 'dance' } },
  ];
  const calls = [
    ['list_bots'],
    ['send_to_bot', { bot: 'Nova', message: 'hi' }],
    ['send_to_bot', { bot: 'Later', message: 'hi', wait: false }],
    ['send_to_bot', { bot: 'Slow', message: 'hi' }],
    ['read_bot_chat', { bot: 'Nova', query: 'pots' }],
    ['read_bot_chat', { bot: 'Quiet' }],
    ['interrupt_bot', { bot: 'Nova' }],
    ['interrupt_bot', { bot: 'Nobody' }],
  ].map(([name, input], i) => ({
    id: 20 + i,
    method: 'tools/call',
    params: { name, arguments: input },
  }));
  const input = ['not json', ...[...messages, ...calls].map(message => JSON.stringify(message))].join('\n');
  const { out } = await run('teammcp.mjs', [], { input: input + '\n' });
  const answers = Object.fromEntries(
    out
      .trim()
      .split('\n')
      .map(line => JSON.parse(line))
      .map(answer => [answer.id, answer]),
  );
  assert.equal(Object.keys(answers).length, 13);
  assert.equal(answers[1].result.protocolVersion, '2025-01-01');
  assert.deepEqual(answers[1].result.serverInfo, { name: 'brok-team', version: '1.0.0' });
  assert.deepEqual(answers[2].result, {});
  assert.equal(JSON.stringify(answers[3].result).length, TOOLS_LENGTH);
  assert.deepEqual(answers[9].error, { code: -32601, message: 'method not found' });
  assert.deepEqual(answers[10].error, { code: -32602, message: 'unknown tool' });
  assert.deepEqual(
    calls.map(({ id }) => answers[id].result.content[0].text),
    [
      'Nova (team lead) [working]: Leads\nGarden (group room) [paused]',
      'Nine pots.',
      'Sent; the Bot is working on it.',
      'Still working. Check later with read_bot_chat.',
      '[user] How many?\n\n[Nova] Nine.',
      'Nothing yet.',
      'Stopped.',
      'Error: No such Bot',
    ],
  );
  assert.equal(answers[27].result.isError, true);
});

test('sharing a team from the terminal shows the key of this Brok', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-terminal-'));
  const windowKey = 'k'.repeat(43);
  fs.writeFileSync(path.join(folder, 'window.key'), windowKey);
  const env = { BROK_DATA: folder };
  assert.equal((await run('cli.mjs', ['team', 'export', 'Pots'], { env })).code, 0);
  assert.equal(asked.at(-1).windowKey, windowKey);
  fs.rmSync(folder, { recursive: true });
});
