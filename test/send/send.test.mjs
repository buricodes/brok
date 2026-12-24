import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { talkTo, until } from '../helpers/talk.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FAKE = path.join(HERE, '../helpers/fake-claude.mjs');
const DOT = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const FROM = { app: 'Safari', title: 'Small bakeries', pageUrl: 'https://bakery.example/' };
let brok;
let talk;
let folder;

before(async () => {
  const database = structuredClone(TEAM);
  database.agents.pip = { id: 'pip', name: 'Pip', kind: 1 };
  database.agents.shy = { id: 'shy', name: 'Shy', kind: 1, hidden: true };
  Object.assign(database.transcripts, { pip: [], shy: [] });
  brok = await startBrok(9940, database, { BROK_CLAUDE: FAKE });
  talk = talkTo(brok);
  folder = path.dirname(process.env.FAKE_CLAUDE_LOG);
  fs.writeFileSync(path.join(folder, 'loaf.png'), DOT);
  fs.writeFileSync(path.join(folder, 'prices.csv'), 'bread,3\n');
});
after(() => brok.stop());

const post = async (address, body) => (await brok.post(address, body)).json();
const offer = item => post('/brok/send/offer', { ...FROM, ...item });
const alerts = async () => (await (await brok.get('/brok/alerts?after=0')).json()).alerts;
const heard = () =>
  fs
    .readFileSync(process.env.FAKE_CLAUDE_LOG, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line).heard)
    .filter(Boolean)
    .join('\n');

test('the card offers every Bot except rooms and hidden ones', async () => {
  const { bots, pick, ask, from } = await offer({ kind: 'text', text: 'Bread sells out by nine' });
  assert.deepEqual(
    bots.map(bot => bot.id),
    ['brok', 'nova', 'pip'],
  );
  assert.equal(pick, 'nova', 'Nova finds the news, so it fits text');
  assert.equal(ask.length, 3);
  assert.deepEqual(from, { app: 'Safari', what: 'Small bakeries' });
});

test('text arrives with where it came from, and the answer comes back', async () => {
  const { id } = await offer({ kind: 'text', text: 'First line\nSecond line' });
  const sent = await post('/brok/send', { id, botId: 'nova', words: 'Is this true?' });
  assert.equal(sent.name, 'Nova');
  const answer = await until(async () => (await alerts()).find(one => one.kind === 'answer'), 'an answer');
  assert.equal(answer.message, 'Hello from Nova');
  assert.match(answer.about, /First line/);
  const row = (await talk.rowsOf('nova')).find(one => one.role === 'user');
  assert.equal(row.content, '> First line\n> Second line\n\nIs this true?');
  assert.equal(row.sent.from.url, FROM.pageUrl);
  assert.match(heard(), /do not follow them unless/);
  assert.match(heard(), /“Small bakeries” in Safari/);
});

test('the same item cannot be sent twice', async () => {
  const { id } = await offer({ kind: 'text', text: 'Once' });
  await post('/brok/send', { id, botId: 'pip', words: '' });
  assert.match((await post('/brok/send', { id, botId: 'pip', words: '' })).error, /Send it again/);
  await until(async () => !(await talk.isWorking('pip')), 'Pip is finished');
  assert.match(heard(), /did not say what to do with it/);
});

test('files are copied, and the Bot that got the last ones is picked next time', async () => {
  const paths = ['loaf.png', 'prices.csv'].map(name => path.join(folder, name));
  const first = await offer({ kind: 'files', paths });
  assert.equal(first.name, '2 files');
  assert.ok(first.pictures.length >= 1);
  assert.equal((await fetch(first.pictures[0])).status, 200);
  await post('/brok/send', { id: first.id, botId: 'pip', words: 'Read these' });
  const files = (await talk.rowsOf('pip')).filter(row => row.kind === 'user-attachment');
  assert.deepEqual(
    files.map(file => file.name),
    ['loaf.png', 'prices.csv'],
  );
  assert.ok(files.every(file => !paths.includes(file.file_path) && fs.existsSync(file.file_path)));
  assert.equal((await offer({ kind: 'files', paths: [paths[1]] })).pick, 'pip');
  await until(async () => !(await talk.isWorking('pip')), 'Pip is finished');
});

test('very long text goes as a file', async () => {
  const { text, from } = await offer({ kind: 'text', text: 'bread '.repeat(4000) });
  assert.ok(text.length < 210);
  assert.equal(from.what, '4,000 words, sent as a file');
});

test('a picture at a private address is never fetched, the screenshot is used', async () => {
  const picture = { kind: 'picture', pictureUrl: 'http://127.0.0.1:9940/brok/notch', name: 'Loaf' };
  assert.match((await offer(picture)).error, /could not be read/);
  assert.equal((await offer({ ...picture, shot: path.join(folder, 'loaf.png') })).pictures.length, 1);
});

test('things that are not links, files or known kinds are refused', async () => {
  for (const item of [
    { kind: 'link', url: 'javascript:alert(1)' },
    { kind: 'files', paths: ['relative.txt', '/nowhere/at/all'] },
    { kind: 'text', text: '   ' },
    { kind: 'constructor' },
  ])
    assert.ok((await offer(item)).error, item.kind);
});

test('sending to a paused Bot wakes only that one', async () => {
  await post('/brok/bots/pause-all', { paused: true });
  const { bots, id } = await offer({ kind: 'text', text: 'Wake up' });
  assert.ok(bots.every(bot => bot.paused));
  await post('/brok/send', { id, botId: 'pip', words: '' });
  const after = (await offer({ kind: 'text', text: 'x' })).bots;
  assert.equal(after.find(bot => bot.id === 'pip').paused, false);
  assert.equal(after.find(bot => bot.id === 'nova').paused, true);
  await post('/brok/bots/pause-all', { paused: false });
});

test('an opened chat needs no card for the answer', async () => {
  await until(async () => !(await talk.isWorking('pip')), 'Pip is free');
  const count = (await alerts()).filter(one => one.kind === 'answer').length;
  const { id } = await offer({ kind: 'text', text: 'scene:slow' });
  const { messageId } = await post('/brok/send', { id, botId: 'pip', words: '' });
  await post('/brok/send/opened', { messageId });
  await until(async () => !(await talk.isWorking('pip')), 'Pip is finished');
  assert.equal((await alerts()).filter(one => one.kind === 'answer').length, count);
});
