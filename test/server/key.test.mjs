import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { WebSocket } from '../../backend/node_modules/ws/wrapper.mjs';
import { startBrok } from '../helpers/brok.mjs';

const PORT = 9864;
const OWN = `http://127.0.0.1:${PORT}`;
const JSON_TYPE = { 'content-type': 'application/json' };
let brok;
let key;
const keyFile = () => path.join(process.env.BROK_DATA, 'window.key');

before(async () => {
  brok = await startBrok(PORT, undefined, { BROK_WITHOUT_KEY: '' });
  key = { 'x-brok-key': fs.readFileSync(keyFile(), 'utf8') };
});
after(() => brok.stop());

function ask(address, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((done, failed) => {
    const request = http.request(
      { host: '127.0.0.1', port: PORT, path: address, method, headers },
      answer => {
        let text = '';
        answer.on('data', part => (text += part));
        answer.on('end', () => done({ status: answer.statusCode, headers: answer.headers, text }));
      },
    );
    request.on('error', failed);
    request.end(body);
  });
}
const post = (address, headers, body = '{}') =>
  ask(address, { method: 'POST', headers: { ...JSON_TYPE, ...headers }, body });

test('the key is made once and only the user may read it', () => {
  assert.match(key['x-brok-key'], /^[\w-]{43}$/);
  assert.equal(fs.statSync(keyFile()).mode & 0o777, 0o600);
});

test('without the key nothing can be read or changed', async () => {
  for (const headers of [{}, { 'x-brok-key': 'wrong' }, { host: 'localhost' }]) {
    assert.equal((await ask('/brok/app/state', { headers })).status, 403);
    assert.equal((await ask('/brok/app', { headers })).status, 403);
    assert.equal((await post('/brok/bots/set', headers)).status, 403);
    assert.equal((await post('/rpc/BotService/ListUserBotMemories', headers)).status, 403);
  }
});

test('no way of writing an address gets around the key', async () => {
  for (const start of [
    '/mcp/..',
    '/files/..',
    '/upload/..',
    '/mcp/%2e%2e',
    '/mcp/\\\\..\\\\..',
    '/mcp/x/../..',
    '//127.0.0.1',
    '/.',
  ])
    for (const place of ['/brok/app/state', '/rpc/BotService/ListUserBotMemories'])
      assert.equal((await post(start + place)).status, 403, start);
  assert.equal((await ask('/mcp/../brok/app/state')).status, 403);
});

test('a malformed request is refused and Brok goes on', async () => {
  for (const [address, headers] of [
    ['//', {}],
    ['/brok/app', { host: 'localhost:99999' }],
    ['http://[', {}],
  ])
    assert.equal((await ask(address, { headers })).status, 403);
  const socket = new WebSocket(`ws://127.0.0.1:${PORT}//`);
  await new Promise(done => socket.once('error', done));
  assert.equal((await fetch(`http://127.0.0.1:${PORT + 1}/health`)).status, 200);
  assert.equal(
    await new Promise(done => http.get({ port: PORT + 1, path: '//' }, answer => done(answer.statusCode))),
    403,
  );
  assert.equal((await ask('/brok/app/state', { headers: key })).status, 200);
});

test('with the key everything works', async () => {
  assert.equal((await ask('/brok/app/state', { headers: key })).status, 200);
  assert.equal((await post('/rpc/BotService/ListUserBotMemories', key)).status, 200);
});

test('the return page of a sign in and the addresses of Bots need no key', async () => {
  assert.notEqual((await ask('/brok/apps/back?state=x&code=y')).status, 403);
  assert.equal((await post('/mcp/unknown')).status, 404);
});

test('a page on another local port is a stranger, also with the key', async () => {
  for (const origin of ['http://127.0.0.1:3000', 'http://localhost:9864', 'https://shop.example'])
    assert.equal((await post('/brok/bots/set', { ...key, origin })).status, 403);
  assert.equal((await post('/rpc/BotService/ListUserBotMemories', { ...key, origin: OWN })).status, 200);
});

test('calls only accept JSON', async () => {
  const headers = { ...key, 'content-type': 'text/plain', origin: OWN };
  const { text } = await ask('/rpc/BotService/ListUserBotMemories', { method: 'POST', headers, body: '{}' });
  assert.doesNotMatch(text, /nova/i);
});

test('other sites may not show the pages of Brok inside their own', async () => {
  const policyOf = async address => (await ask(address, { headers: key })).headers['content-security-policy'];
  assert.match(await policyOf('/brok/app'), /frame-ancestors 'none'/);
  assert.match(await policyOf('/brok/status'), /frame-ancestors 'self'/);
});

test('the live line for speech needs the key as well', async () => {
  const socket = new WebSocket(`ws://127.0.0.1:${PORT}/brok/stt-live`);
  const { message } = await new Promise(done => socket.once('error', done));
  assert.match(message, /403/);
});
