import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chatRow, useSandbox } from '../helpers/sandbox.mjs';

const sandbox = useSandbox();
const oldAsk = (id, status) =>
  chatRow(id, {
    kind: 'send-message',
    message: { type: 'login-ask', ask: { status, site: 'example.com', why: 'x' } },
  });
sandbox.writeDatabase({
  agents: {
    brok: { id: 'brok', name: 'Brok', kind: 1 },
    nova: { id: 'nova', name: 'Nova', kind: 1 },
    room: { id: 'room', name: 'Room', kind: 2 },
  },
  settings: { mainAgentId: 'brok' },
  transcripts: { nova: [oldAsk('row1', 'ask'), oldAsk('row2', 'typing'), oldAsk('row3', 'in')] },
});
const { db } = await import('../../backend/src/lib/store.ts');
const Logins = await import('../../backend/src/modules/logins/index.ts');
const call = (name, input) => Logins.OPS[name](input);
const vaultFile = path.join(sandbox.folder, 'signins.enc');

test('questions from before a restart are over', () => {
  const statuses = db.transcripts.nova.map(row => row.body.message.ask.status);
  assert.deepEqual(statuses, ['gone', 'gone', 'in']);
});

test('a login is kept without its password', () => {
  const { logins } = call('signin-add', {
    site: 'https://www.github.com/login',
    user: ' ada@example.com ',
    pass: 'made up one',
    bots: ['nova', 'nova', 'room', 'nobody'],
  });
  const [{ id, at, ...login }] = logins;
  assert.match(id, /^log_/);
  assert.deepEqual(login, {
    site: 'github.com',
    name: 'GitHub',
    user: 'ada@example.com',
    bots: ['nova'],
    ask: true,
    usedAt: 0,
  });
  assert.deepEqual(Object.keys(db.signins[0]), ['id', 'site', 'name', 'user', 'bots', 'ask', 'at']);
  assert.equal(JSON.stringify(db.signins).includes('made up one'), false);
  assert.equal(fs.readFileSync(vaultFile).includes('made up one'), false);
});

test('the same person on the same site is one login', () => {
  const [{ id }] = call('signins').logins;
  const { logins } = call('signin-add', {
    site: 'github.com',
    user: 'ADA@example.com',
    pass: 'two',
    bots: ['brok'],
  });
  assert.equal(logins.length, 1);
  assert.equal(logins[0].id, id);
  assert.deepEqual(logins[0].bots, ['nova', 'brok']);
});

test('what cannot be a login is refused in words', () => {
  const add = input => () => call('signin-add', { site: 'example.com', user: 'ada', pass: 'x', ...input });
  assert.throws(add({ site: 'http://example.com' }), /Enter the website, such as example\.com\./);
  assert.throws(add({ user: ' ' }), /Enter the name or email you sign in with\./);
  assert.throws(add({ pass: '' }), /Enter the password\./);
  for (const input of [
    { user: 'a'.repeat(321) },
    { pass: 'a'.repeat(1001) },
    { pass: 'a\nb' },
    { user: 'a\0b' },
  ])
    assert.throws(add(input), /That does not look like a name and password\./);
  assert.equal(call('signins').logins.length, 1);
});

test('who may use a login and whether it asks can be changed', () => {
  const [{ id }] = call('signins').logins;
  assert.deepEqual(call('signin-bots', { id, bots: ['nova', 'room'] }).logins[0].bots, ['nova']);
  assert.equal(call('signin-ask', { id, ask: false }).logins[0].ask, false);
  assert.equal(call('signin-pass', { id, pass: 'three' }).logins.length, 1);
  assert.throws(() => call('signin-pass', { id, pass: '' }), /Enter the password/);
  assert.throws(() => call('signin-ask', { id: 'nothing' }), /That login is not here any more\./);
});

test('logins are listed by name, then by person', () => {
  call('signin-add', { site: 'my-shop.com', user: 'b', pass: 'x' });
  call('signin-add', { site: 'my-shop.com', user: 'a', pass: 'x' });
  const listed = call('signins').logins.map(({ name, user }) => `${name} ${user}`);
  assert.deepEqual(listed, ['GitHub ada@example.com', 'My shop a', 'My shop b']);
});

test('a Bot knows which sites are saved for it, never the names or passwords', () => {
  const note = Logins.promptNote('nova');
  assert.match(note, /You are never given the password, .* Saved for you: github\.com\.$/);
  assert.equal(note.includes('ada'), false);
  assert.doesNotMatch(Logins.promptNote('brok'), /Saved for you/);
  Logins.forgetBot('nova');
  assert.doesNotMatch(Logins.promptNote('nova'), /Saved for you/);
});

test('a login that is removed takes its password along', () => {
  const before = fs.readFileSync(vaultFile).length;
  for (const { id } of call('signins').logins) call('signin-remove', { id });
  assert.deepEqual(call('signins'), { logins: [] });
  assert.ok(fs.readFileSync(vaultFile).length < before);
  assert.throws(() => call('signin-remove', { id: 'nothing' }), /not here any more/);
});

test('a browser can be borrowed, which counts as typing', () => {
  assert.equal(Logins.typing('nova'), false);
  Logins.borrow('nova', true);
  assert.equal(Logins.typing('nova'), true);
  Logins.borrow('nova', false);
  assert.equal(Logins.typing('nova'), false);
});

test('the tool and the calls keep their names', () => {
  assert.deepEqual(
    Logins.TOOLS.map(({ name, inputSchema }) => [name, inputSchema.required]),
    [['sign_in', ['why']]],
  );
  assert.deepEqual(Object.keys(Logins.OPS), [
    'signins',
    'signin-add',
    'signin-remove',
    'signin-bots',
    'signin-ask',
    'signin-pass',
    'signin-reply',
  ]);
});
