import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { startMacApp } from '../helpers/mac-process.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';
import { ROOT } from '../../tools/mac-app/bundle.mjs';

const MASCOT = path.join(ROOT, 'mascot');
const BROK = 'http://127.0.0.1:8799';
const { folder } = useSandbox();
fs.writeFileSync(path.join(folder, 'window.key'), 'the-key');
Object.defineProperty(process, 'platform', { value: 'darwin' });
const mac = await startMacApp(path.join(MASCOT, 'dist/main.cjs'), { folder });
const since = async work => {
  mac.log.length = 0;
  await work();
  return mac.log;
};
const named = (log, name) => log.filter(([what]) => what === name).map(([, ...rest]) => rest);
const sentTo = (log, channel) =>
  named(log, 'send')
    .filter(([, name]) => name === channel)
    .map(([, , ...given]) => given);

test('the notch listens on this computer only and keeps its key to itself', () => {
  assert.deepEqual(named(mac.log, 'listen'), [[8798, '127.0.0.1']]);
  const file = path.join(folder, 'Library/Application Support/Brok/mascot.token');
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
});
test('every page and preload it opens is really there', () => {
  const files = named(mac.log, 'load file').map(([, file]) => file);
  const preloads = named(mac.log, 'new window').map(([, options]) => options.webPreferences.preload);
  assert.ok(files.length >= 3);
  for (const file of [...files, ...preloads]) assert.ok(fs.existsSync(file), file);
});
test('nothing answers without the key, a wrong method or an unknown address', async () => {
  for (const [method, url] of [
    ['POST', '/hands'],
    ['GET', '/screen'],
    ['GET', '/mail'],
  ])
    assert.equal((await mac.request(method, url, {}, 'wrong')).status, 404);
  for (const url of ['/hands', '/pim', '/page', '/pick', '/grab', '/sound', '/nothing'])
    assert.equal((await mac.request('GET', url)).status, 404);
});
test('only Brok may use the microphone, and only the notch the sound of a call', () => {
  const { defaultSession } = mac.electron.session;
  const mayUse = (url, permission) => {
    let answer;
    defaultSession.permission({ getURL: () => url }, permission, found => (answer = found), {});
    return answer;
  };
  const page = name => pathToFileURL(path.join(MASCOT, 'dist/windows', name)).href;
  assert.equal(mayUse(`${BROK}/brok/app`, 'media'), true);
  for (const url of [`${BROK}0/x`, `${BROK}.shop.example/`, 'https://shop.example/', 'file:///etc/x.html'])
    assert.equal(mayUse(url, 'media'), false, url);
  assert.equal(mayUse(`${BROK}/brok/app`, 'display-capture'), false);
  assert.equal(mayUse(page('notch.html'), 'display-capture'), true);
  assert.equal(mayUse(page('stage.html'), 'display-capture'), false);
});
test('the window stays on Brok, and only web links open outside', async () => {
  await mac.say('open-app', { page: 'inbox', item: 'i1' });
  const window = mac.windows.find(({ url }) => url === `${BROK}/brok/app`);
  const goTo = url => {
    let isStopped = false;
    window.webContents.emit('will-navigate', { preventDefault: () => (isStopped = true) }, url);
    assert.deepEqual(window.openHandler({ url }), { action: 'deny' });
    return isStopped;
  };
  const log = await since(() => {
    assert.equal(goTo(`${BROK}/brok/app?x`), false);
    for (const url of [`${BROK}9/`, 'https://shop.example/', 'file:///etc/passwd', 'x-apple:run'])
      assert.equal(goTo(url), true);
  });
  const opened = new Set(named(log, 'open outside').map(([url]) => url));
  assert.ok(opened.has('https://shop.example/'));
  assert.ok(![...opened].some(url => /^(file|x-apple):/.test(url)));
});
test('only the Brok window itself can pick folders', async () => {
  assert.deepEqual(await mac.ask('pick-folders'), []);
  mac.sender = mac.windows.find(({ url }) => url?.startsWith(BROK)).webContents;
  assert.deepEqual(await mac.ask('pick-folders'), ['/picked']);
  mac.sender = null;
});
test('holding Option dictates, and the words are typed where the user was', async () => {
  mac.keys = 4;
  const started = await since(() => mac.advance(500));
  assert.deepEqual(sentTo(started, 'dictate-start'), [[{ lead: ' ', relaxed: true, target: 10 }]]);
  const typed = await since(() =>
    mac.ask('replace-typed', { from: 'hello wrld', to: 'hello world', target: 10 }),
  );
  assert.deepEqual([named(typed, 'backspace'), named(typed, 'type')], [[[3]], [['orld']]]);
  const elsewhere = await since(() => mac.ask('replace-typed', { from: 'a', to: 'b', target: 99 }));
  assert.deepEqual([named(elsewhere, 'type'), mac.clipboard], [[], 'b']);
  mac.keys = 0;
  assert.equal(sentTo(await since(() => mac.advance(200)), 'dictate-stop').length, 1);
});
test('the day keeps no window title of a password app', async () => {
  const secret = { app: 'Passwords', title: 'Bank', pid: 30, bundleId: 'com.apple.Passwords' };
  mac.answers.screens = () => ({ front: { ...secret }, screens: [{ name: 'D', windows: [{ ...secret }] }] });
  const asked = named(await since(() => mac.advance(130_000)), 'ask Brok');
  const samples = asked.filter(([url]) => url.endsWith('/brok/day/samples')).at(-1)[3];
  assert.ok(samples.samples.length > 1);
  assert.ok(!JSON.stringify(samples.samples.at(-1)).includes('Bank'));
  delete mac.answers.screens;
});
test('what is in front is not read from a password app', async () => {
  mac.front = { pid: 30, name: 'Passwords', bundleId: 'com.apple.Passwords' };
  let answer;
  const log = await since(async () => (answer = await mac.request('GET', '/focus?text=1')));
  assert.deepEqual(answer.body, { app: 'Passwords', bundleId: 'com.apple.Passwords', offLimits: true });
  assert.ok(!named(log, 'mac').some(([name]) => name === 'focus'));
  mac.front = { pid: 10, name: 'Notes', bundleId: 'com.apple.Notes' };
});
test('a job reads its own window and never asks which page the user has open', async () => {
  const brave = { pid: 40, name: 'Brave Browser', bundleId: 'com.brave.Browser' };
  const was = mac.running;
  mac.running = [...(was || []), brave];
  const log = await since(() => mac.request('GET', '/focus?text=1&pid=40&mine=1'));
  const [, asked] = named(log, 'mac').find(([name]) => name === 'focus');
  assert.equal(asked.mine, true);
  assert.ok(!JSON.stringify(log).includes('active tab'));
  mac.running = was;
});
test('preferences from the window keep what they do not know', async () => {
  await mac.request('POST', '/prefs', { sounds: false, polish: 'maybe', styles: { email: 'casual' } });
  const saved = JSON.parse(fs.readFileSync(path.join(folder, 'prefs.json'), 'utf8'));
  assert.equal(saved.sounds, false);
  assert.equal(saved.polish, true);
  assert.deepEqual(saved.styles, { messages: 'very casual', email: 'casual', other: 'very casual' });
});
