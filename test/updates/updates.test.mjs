import test, { beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useSandbox } from '../helpers/sandbox.mjs';
import { TEAM } from '../helpers/brok.mjs';
import { until } from '../helpers/talk.mjs';

const sandbox = useSandbox({ BROK_REPO: 'made-up/brok' });
sandbox.writeDatabase(TEAM);
const tools = path.join(sandbox.folder, 'tools');
const told = path.join(sandbox.folder, 'told');
fs.mkdirSync(tools);
for (const name of ['osascript', 'notify-send'])
  fs.writeFileSync(path.join(tools, name), `#!/bin/sh\necho "$@" >> ${told}\n`, { mode: 0o755 });
process.env.PATH = `${tools}:/usr/bin:/bin`;

const Updates = await import('../../backend/src/modules/updates/index.ts');
const { db } = await import('../../backend/src/lib/store.ts');
let asked = [];
let answer;
globalThis.fetch = async address => {
  asked.push(address);
  return answer();
};
const release = (tag, more = {}) =>
  Response.json({ tag_name: tag, body: 'New things', html_url: 'https://example.com/r', ...more });
beforeEach(() => {
  asked = [];
  db.update = {};
  db.inbox = [];
});

test('versions are compared number by number', () => {
  assert.equal(Updates.newer('v1.10.0', '1.9.9'), true);
  assert.equal(Updates.newer('0.3.2', '0.3.2'), false);
  assert.equal(Updates.newer('0.3.1', '0.3.2'), false);
  assert.equal(Updates.newer('1', '0.9.9'), true);
  assert.equal(Updates.newer('0.4.0-beta', '0.3.9'), true);
});

test('before the first look nothing is known', () => {
  assert.deepEqual(Updates.state(), {
    current: Updates.VERSION,
    latest: null,
    notes: '',
    url: '',
    publishedAt: null,
    checkedAt: null,
    available: false,
    installing: false,
    canInstall: false,
    error: null,
  });
  assert.match(Updates.VERSION, /^\d+\.\d+\.\d+$/);
});

test('a quiet look finds a new version and tells nobody', async () => {
  answer = () => release('v99.0.0', { published_at: '2027-01-01', body: 'x'.repeat(5000) });
  const [state, same] = await Promise.all([Updates.check({ quiet: true }), Updates.check({ quiet: true })]);
  assert.equal(state, same);
  assert.deepEqual(asked, ['https://api.github.com/repos/made-up/brok/releases/latest']);
  assert.deepEqual([state.latest, state.available, state.notes.length], ['99.0.0', true, 4000]);
  assert.deepEqual([state.publishedAt, state.url], ['2027-01-01', 'https://example.com/r']);
  assert.equal(db.inbox.length, 0);
  assert.equal('toldFor' in db.update, false);
});

test('a new version is told once', async () => {
  answer = () => release('v99.0.0');
  await Updates.check();
  await Updates.check();
  assert.equal(db.update.toldFor, '99.0.0');
  assert.equal(db.inbox.length, 1);
  assert.equal(db.inbox[0].title, 'Update available');
  assert.deepEqual(
    [db.inbox[0].count, db.inbox[0].key, db.inbox[0].level],
    [1, 'update:99.0.0', 'attention'],
  );
  await until(() => fs.existsSync(told) && fs.readFileSync(told, 'utf8'), 'the computer told the user');
  assert.equal(fs.readFileSync(told, 'utf8').trim().split('\n').length, 1);
});

test('the version that runs is not news', async () => {
  answer = () => release(`v${Updates.VERSION}`);
  assert.equal((await Updates.check()).available, false);
  assert.equal(db.inbox.length, 0);
});

test('no release and a failed look are remembered', async () => {
  answer = () => new Response('', { status: 404 });
  assert.equal((await Updates.check()).error, null);
  answer = () => new Response('', { status: 500 });
  const failed = await Updates.check();
  assert.equal(failed.error, 'GitHub answered 500');
  assert.ok(failed.checkedAt);
});

test('a copy that no installer made is never replaced', () => {
  assert.equal(Updates.canInstall(), false);
  assert.throws(() => Updates.install(), { message: /was not installed with the installer/ });
  assert.equal('installing' in db.update, false);
});

test('starting clears what an update left behind and looks again every six hours', async () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  answer = () => release(`v${Updates.VERSION}`);
  db.update = { installing: 5, latest: '0.0.1', toldFor: '0.0.1' };
  Updates.start();
  assert.deepEqual(db.update, { latest: '0.0.1' });
  mock.timers.tick(19_999);
  assert.equal(asked.length, 0);
  mock.timers.tick(1);
  assert.equal(asked.length, 1);
  mock.timers.reset();
});
