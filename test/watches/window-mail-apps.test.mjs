import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { act, FAKE_CLAUDE, lastCard, saved, toolsOf } from '../helpers/bot-tools.mjs';
import { startFakeApps } from '../helpers/fake-app.mjs';
import { startFakeNotch } from '../helpers/fake-notch-app.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { startWatchedSite } from '../helpers/watched-site.mjs';

const steady = text =>
  text
    .replace(/outside_content_\w{8}/g, 'outside_content_TAG')
    .replace(/\b(wd|w|e|al|in)_[a-z0-9]{10,}/g, '$1_ID')
    .replace(/\b\d{13}(\.\d+)?\b/g, '1');
const same = useRecording(path.join(import.meta.dirname, 'window-mail-apps.json'), steady);
const onMac = { skip: process.platform !== 'darwin' && 'the hidden window is part of the Mac app' };
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-watches-'));
const opened = path.join(folder, 'opened.txt');
const PARTS = [
  { path: '#price', sig: 'p', text: '£100', box: [1, 2, 3, 4] },
  { path: '#name', sig: 'h1', text: 'Kettle' },
];
let brok;
let site;
let notch;
let apps;
let nova;
let seen;
let emails = [];

before(async () => {
  fs.writeFileSync(opened, '');
  site = await startWatchedSite(9632);
  apps = await startFakeApps(9634);
  notch = await startFakeNotch();
  notch.answers['/page'] = () => seen;
  notch.answers['/mail'] = () => emails;
  const database = structuredClone(TEAM);
  database.emailAccounts = [{ address: 'sam@example.com', provider: 'iCloud', route: 'mail', mailId: 'm1' }];
  brok = await startBrok(9630, database, {
    ...notch.settings,
    BROK_CLAUDE: FAKE_CLAUDE,
    BROK_WATCH_LOCAL: '1',
    BROK_WATCH_AGAIN: '20',
    BROK_WATCH_TICK: '600000',
    BROK_APPS_TEST: apps.base,
    BROK_OPENED: opened,
  });
  notch.letIn();
  nova = await toolsOf(brok, 'nova');
});
after(async () => {
  await brok?.stop();
  site?.stop();
  notch?.stop();
  apps?.close();
  fs.rmSync(folder, { recursive: true, force: true });
});

const show = more => {
  seen = { url: `${site.url}/shop`, title: 'Kettle shop', status: 200, found: true, parts: PARTS, ...more };
};
const part = (text, more) => show({ part: '#price', sig: 'p', text, ...more });
const askedPage = () => notch.asked.filter(([url]) => url === '/page').at(-1)[1];
const start = async given => (await act(brok, 'watch-start', { id: given.id })).watch;
const look = watch => act(brok, 'watch-now', { id: watch.id });
const offered = async () => (await lastCard(brok, 'nova', 'watch-ask')).message.draft;

test('a page is first seen through the hidden window', onMac, async () => {
  site.show('/shop', '<p id="price">loading</p>');
  part('£100', { picture: Buffer.from('made-up-picture').toString('base64') });
  const made = await act(brok, 'watch-draft', { agentId: 'nova', link: `${site.url}/shop` });
  same('a draft from the window', made);
  same('what the window was asked', askedPage());
  const file = path.join(process.env.BROK_DATA, 'watch', `${made.id}.jpg`);
  assert.equal(fs.readFileSync(file, 'utf8'), 'made-up-picture');
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  const watch = await start(made);
  assert.equal(notch.asked.filter(([url]) => url === '/page').length, 2);
  part('£90');
  same('a change in the window', await look(watch));
  same('what the window was asked later', askedPage());
  for (const [name, answer] of Object.entries({
    slow: { error: 'slow' },
    local: { error: 'local' },
    odd: { error: 'odd' },
    'a wall': { status: 403, parts: [], found: false },
    'a password': { found: false, password: true },
    'signed out': { url: `${site.url}/login` },
    gone: { status: 410 },
    lost: { found: false, text: '' },
  })) {
    part('£90', answer);
    same(`the window says ${name}`, (await look(watch)).fault);
  }
  notch.answers['/page/signin'] = () => ({ ok: true });
  same('a sign in', await act(brok, 'watch-signin', { id: watch.id }));
  same('what is opened', notch.asked.find(([url]) => url === '/page/signin')[1]);
  notch.answers['/page/signin'] = () => ({ error: 'fail' });
  same('a sign in that fails', await act(brok, 'watch-signin', { id: watch.id }));
});

test('a page both can read is read without the window', onMac, async () => {
  site.show('/shop', '<h1 id="name">Kettle</h1><p id="price">£100</p>');
  part('£100');
  const watch = await start(await act(brok, 'watch-draft', { agentId: 'nova', link: `${site.url}/shop` }));
  const before = notch.asked.length;
  await look(watch);
  assert.equal(notch.asked.length, before);
  site.show('/shop', '<h1 id="name">Kettle</h1>');
  part('£80');
  same('the window finds it again', await look(watch));
  await look(watch);
  same('the window cannot see it', (part('', { error: 'slow' }), (await look(watch)).fault));
});

test('drafts when the window has trouble', onMac, async () => {
  const link = `${site.url}/shop`;
  for (const error of ['local', 'offline', 'slow']) {
    show({ error });
    same(`a draft while the window says ${error}`, await act(brok, 'watch-draft', { agentId: 'nova', link }));
  }
  show({ error: 'slow' });
  same('neither can see it', await act(brok, 'watch-draft', { agentId: 'nova', link: `${site.url}/none` }));
});

test('emails are watched by sender and words', onMac, async () => {
  same('offered', await nova.call('watch_for', { from: 'Ada', words: 'plan', every_minutes: 1 }));
  const watch = await start(await offered());
  same('the watch', watch);
  const email = (id, from, subject) => ({
    id,
    from,
    subject,
    unread: true,
    snippet: 'Hello',
    at: new Date(Date.now() + 1000).toISOString(),
  });
  emails = [email(1, 'Ada <ada@example.com>', 'The plan'), email(2, 'Bo <bo@example.com>', 'The plan')];
  same('one that fits', await look(watch));
  same('its card', (await lastCard(brok, 'nova', 'watch-change')).message);
  emails = [email(3, 'Ada <ada@example.com>', 'Lunch')];
  same('none that fits', await look(watch));
  await act(brok, 'watch-set', { id: watch.id, on: false });
  await act(brok, 'watch-set', { id: watch.id, on: true });
  same('email has no sign in', await act(brok, 'watch-signin', { id: watch.id }));
});

test('a connected app is watched with a tool that only reads', async () => {
  await act(brok, 'app-connect', { id: 'linear', bots: ['nova'] });
  const page = new URL(fs.readFileSync(opened, 'utf8').split('\n').filter(Boolean).at(-1));
  await brok.get(`/brok/apps/back?state=${page.searchParams.get('state')}&code=good`);
  const wish = { app: 'Linear', tool: 'list_notes', input: '{"folder":"a"}' };
  same('a tool that writes', await nova.call('watch_for', { ...wish, tool: 'createNote' }));
  same('a tool that is not there', await nova.call('watch_for', { ...wish, tool: 'nothing' }));
  same('input that is broken', await nova.call('watch_for', { ...wish, input: '{' }));
  same('an app is offered', await nova.call('watch_for', { ...wish, tell_when: 'below' }));
  const watch = await start(await offered());
  same('an app watch', watch);
  assert.deepEqual(apps.calls.at(-1), { name: 'list_notes', arguments: { folder: 'a' } });
  assert.deepEqual(saved().watches?.[watch.id]?.input ?? { folder: 'a' }, { folder: 'a' });
  same('nothing new', await look(watch));
  apps.dropsCalls = true;
  same('the app drops the line', (await look(watch)).fault);
  apps.dropsCalls = false;
  apps.access.clear();
  apps.refresh.clear();
  same('the app wants a sign in', (await look(watch)).fault);
});
