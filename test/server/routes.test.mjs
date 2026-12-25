import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startBrok } from '../helpers/brok.mjs';

let brok;
before(async () => (brok = await startBrok(9860)));
after(() => brok.stop());

const READABLE = [
  'accounts',
  'alerts',
  'backups',
  'bots',
  'brain',
  'brain/live',
  'inbox',
  'media',
  'notch',
  'pending',
  'plugins',
  'providers',
  'status',
  'stt-token',
  'update',
  'usage-data',
];
for (const name of READABLE)
  test(`${name} can be read`, async () => {
    const response = await brok.get(`/brok/${name}`);
    assert.equal(response.status, 200);
    assert.ok(!(await response.json()).error);
  });

test('the window opens', async () => {
  const response = await brok.get('/brok/app');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
});

test('every script and style the window asks for exists', async () => {
  const html = await (await brok.get('/brok/app')).text();
  const files = [...html.matchAll(/(?:src="|href="|url\(")(\/brok\/[\w/-]+\.(?:js|css))"/g)].map(
    match => match[1],
  );
  assert.deepEqual(files.sort(), ['/brok/web/brok.css', '/brok/web/brok.js']);
  const missing = [];
  for (const file of files) if ((await brok.get(file)).status !== 200) missing.push(file);
  assert.deepEqual(missing, []);
});

test('only scripts and styles are served as files', async () => {
  for (const file of [
    'engine.ts',
    'server.mjs',
    'package.json',
    'window/../engine.ts',
    'nothing.js',
    'x/index.ts',
  ])
    assert.notEqual((await brok.get(`/brok/${file}`)).status, 200, file);
});

test('changes need a JSON post', async () => {
  assert.equal((await brok.get('/brok/config')).status, 405);
  assert.equal((await brok.post('/brok/nothing')).status, 404);
  assert.equal((await brok.get('/brok/toString')).status, 405);
});

test('a page from another website is refused', async () => {
  const response = await fetch(`${brok.url}/brok/bots`, { headers: { origin: 'https://evil.example' } });
  assert.equal(response.status, 403);
});

test('settings of a Bot are checked before they are saved', async () => {
  const change = body => brok.post('/brok/bots/set', body);
  assert.equal((await change({ id: 'nova', model: 'unknown' })).status, 400);
  assert.equal((await change({ id: 'brok', paused: true })).status, 400);
  assert.equal((await change({ id: 'nobody' })).status, 404);
  assert.equal((await change({ id: 'nova', notify: 'mute', logins: 'private' })).status, 200);
  const nova = (await (await brok.get('/brok/bots')).json()).bots.find(bot => bot.id === 'nova');
  assert.equal(nova.notify, 'mute');
  assert.equal(nova.logins, 'private');
});

test('nothing went wrong on the way', () =>
  assert.deepEqual(
    brok.problems.filter(line => !line.startsWith('refused origin')),
    [],
  ));

test('the sandbox is used, never the real Brok', () => {
  assert.ok(fs.existsSync(`${process.env.BROK_DATA}/brok-db.json`));
  assert.match(process.env.HOME, /brok-test-/);
});
