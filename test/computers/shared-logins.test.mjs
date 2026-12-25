import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cookie, startFakeBrowser } from '../helpers/fake-browser.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const sandbox = useSandbox();
const { SharedLogins } = await import('../../backend/src/modules/computers/index.ts');
const NOVA = { name: 'nova', cdp: 9692 };
const ADA = { name: 'ada', cdp: 9693 };
const file = path.join(sandbox.folder, 'logins.enc');
let nova;
let ada;

before(async () => {
  nova = await startFakeBrowser(NOVA.cdp);
  ada = await startFakeBrowser(ADA.cdp);
});
after(() => {
  nova.stop();
  ada.stop();
});
const sync = () => SharedLogins.sync([NOVA, ADA]);

test('a new login is copied with everything a browser needs', async () => {
  const login = cookie('login', 'one', {
    sameSite: 'Lax',
    priority: 'High',
    partitionKey: { topLevelSite: 'x' },
  });
  nova.cookies = [
    login,
    cookie('over', 'x', { expires: 5 }),
    cookie('visit', 'v', { session: true, expires: -1 }),
  ];
  await sync();
  const { session, ...sent } = login;
  const written = ada.asked.filter(([method]) => method === 'Storage.setCookies').at(-1)[1].cookies;
  assert.deepEqual(written[0], sent);
  assert.deepEqual(
    written.map(one => one.name),
    ['login', 'visit'],
  );
  assert.equal('expires' in written[1], false);
  assert.equal(SharedLogins.count(), 1);
});

test('the jar is encrypted and readable by the user alone', () => {
  const kept = fs.readFileSync(file);
  assert.equal(kept.includes('login'), false);
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  assert.equal(fs.existsSync(`${file}.tmp`), false);
});

test('nothing is written when nothing changed', async () => {
  const before = fs.readFileSync(file);
  await sync();
  assert.deepEqual(fs.readFileSync(file), before);
});

test('a newer value travels and an older computer never writes over it', async () => {
  ada.cookies = ada.cookies.map(one => (one.name === 'login' ? { ...one, value: 'two' } : one));
  await sync();
  assert.equal(nova.valueOf('login'), 'two');
  assert.equal(ada.valueOf('login'), 'two');
});

test('a browser that started again has not signed out', async () => {
  nova.restart();
  nova.cookies = [];
  await sync();
  assert.equal(nova.valueOf('login'), 'two');
  assert.equal(ada.valueOf('login'), 'two');
});

test('signing out travels, the end of a visit does not', async () => {
  nova.cookies = [];
  await sync();
  assert.equal(ada.valueOf('login'), undefined);
  assert.equal(ada.valueOf('visit'), 'v');
});

test('one bad cookie does not hold back the others', async () => {
  ada.refuses = one => one.name === 'bad';
  nova.cookies.push(cookie('bad', '1'), cookie('good', '2'));
  await sync();
  assert.equal(ada.valueOf('good'), '2');
  assert.equal(ada.valueOf('bad'), undefined);
  await sync();
  assert.equal(nova.valueOf('bad'), '1');
});

test('a browser that does not answer is left out', async () => {
  await SharedLogins.sync([{ name: 'gone', cdp: 9689 }, NOVA]);
  assert.equal(nova.valueOf('good'), '2');
});

test('the page is pictured, or null without one', async () => {
  assert.equal(String(await SharedLogins.shot(NOVA.cdp)), 'a picture');
  nova.hasPage = false;
  assert.equal(await SharedLogins.shot(NOVA.cdp), null);
});
