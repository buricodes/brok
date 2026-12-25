import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startChrome } from '../helpers/chrome.mjs';
import { startLoginSite } from '../helpers/login-site.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';
import { until } from '../helpers/talk.mjs';

const LONG_WAIT = 600;
const BROWSER_PORT = 9690;
const SITE_PORT = 9691;
const HERE = `http://localhost:${SITE_PORT}`;
const sandbox = useSandbox({ BROK_LOGIN_LOCAL: '1' });
sandbox.writeDatabase({
  agents: { brok: { id: 'brok', name: 'Brok', kind: 1 }, nova: { id: 'nova', name: 'Nova', kind: 1 } },
  settings: { mainAgentId: 'brok' },
  transcripts: { brok: [], nova: [] },
});
const { db } = await import('../../backend/src/lib/store.ts');
const { Attention } = await import('../../backend/src/modules/approvals/index.ts');
const Logins = await import('../../backend/src/modules/logins/index.ts');
const signIn = (input = { why: 'I need the tickets.' }) => Logins.TOOLS[0].run('nova', input);
const reply = input => Logins.OPS['signin-reply'](input);
const card = () => db.transcripts.nova.at(-1).body.message.ask;
const asked = () => until(() => Attention.listPending()[0], 'the question');
const askedAgain = () =>
  until(() => card().status === 'ask' && card().fault, 'the question again', LONG_WAIT);
let browser;
let site;

const control = (path, method = 'PUT') => fetch(`http://127.0.0.1:${BROWSER_PORT}/json/${path}`, { method });

async function openOnly(address) {
  for (const { id, url } of await browser.pages()) if (url.startsWith('http')) await control(`close/${id}`);
  const opened = await (await control(`new?${encodeURIComponent(address)}`)).json();
  await until(
    async () => (await browser.pages()).some(page => page.id === opened.id && page.title),
    'the page',
  );
}

before(async () => {
  site = await startLoginSite(SITE_PORT);
  browser = await startChrome(BROWSER_PORT);
  Logins.setComputer(async () => BROWSER_PORT);
});
beforeEach(() => {
  site.posted.length = 0;
});
after(async () => {
  await browser?.close();
  site.stop();
});

test('without a computer or a sign in page nothing is asked', async () => {
  Logins.setComputer(async () => undefined);
  await assert.rejects(signIn(), /Your computer is not running, so there is no sign in page to use\./);
  Logins.setComputer(async () => BROWSER_PORT);
  await assert.rejects(signIn(), /^Error: There is no sign in page open in your browser\. Open/);
  await openOnly(`${HERE}/welcome`);
  await assert.rejects(signIn({ why: 'x', site: 'example.com' }), /open in your browser for example\.com\./);
  await openOnly(`${HERE}/account`);
  await assert.rejects(signIn(), /for making an account or changing a password/);
  assert.equal(db.transcripts.nova.length, 0);
});

test('the user types a login, which is saved and typed into the page', async () => {
  await openOnly(`${HERE}/login`);
  const answer = signIn();
  const { id, kind, summary, said } = await asked();
  assert.equal(kind, 'login');
  assert.equal(summary, 'I need the tickets.');
  assert.equal(said, 'Hey, Nova would like to sign in at Localhost. You can say yes in its chat.');
  const { shot, ...ask } = card();
  assert.ok(fs.statSync(shot).size > 100);
  assert.equal(fs.statSync(shot).mode & 0o777, 0o600);
  assert.deepEqual(ask, {
    status: 'ask',
    site: 'localhost',
    host: 'localhost',
    name: 'Localhost',
    why: 'I need the tickets.',
    options: [],
    pick: '',
    fault: '',
    auto: false,
  });
  await reply({ id, act: 'go', user: 'ada@example.com', pass: 'right' });
  assert.equal(
    await answer,
    'Brok signed you in at localhost as ada@example.com. Look at the page to check, then carry on. The browser may offer to save the password: leave that alone.',
  );
  assert.deepEqual(site.posted, [{ user: 'ada@example.com', pass: 'right' }]);
  assert.equal(card().status, 'in');
  assert.equal(JSON.stringify(db).includes('"right"'), false);
  assert.ok(db.signins[0].usedAt > 0);
  assert.deepEqual(Attention.listPending(), []);
  await assert.rejects(reply({ id, act: 'go' }), /This request is no longer open\./);
});

test('while Brok types, nobody else can', async () => {
  await openOnly(`${HERE}/steps`);
  const answer = signIn();
  const { id } = await asked();
  const [{ id: pick }] = db.signins;
  await reply({ id, act: 'always', pick });
  assert.equal(Logins.typing('nova'), true);
  assert.equal(card().status, 'typing');
  await assert.rejects(signIn(), /Brok is already typing a login for you\. Wait for it\./);
  assert.match(await answer, /^Brok signed you in/);
  assert.equal(Logins.typing('nova'), false);
  assert.deepEqual(site.posted, [{ user: 'ada@example.com' }, { pass: 'right' }]);
  assert.equal(db.signins[0].ask, false);
  assert.equal(card().always, true);
});

test('a login that need not ask is typed at once', async () => {
  await openOnly(`${HERE}/login`);
  assert.match(await signIn(), /^Brok signed you in/);
  assert.equal(card().auto, true);
});

test('a wrong password asks the user again and is not left in the page', async () => {
  const [{ id: login }] = db.signins;
  Logins.OPS['signin-pass']({ id: login, pass: 'wrong' });
  await openOnly(`${HERE}/login`);
  const answer = signIn();
  await askedAgain();
  assert.match(card().fault, /^The page did not let Brok in\. The password may be out of date/);
  const { id } = await asked();
  Logins.OPS['signin-pass']({ id: login, pass: 'needs a code' });
  await reply({ id, act: 'go', pick: login });
  assert.match(
    await answer,
    /^Brok typed the login for localhost, and now the page wants a code\..*request_takeover/,
  );
  assert.equal(card().status, 'code');
});

test('a page that moves to another website gets nothing', async () => {
  await openOnly(`${HERE}/moves`);
  const answer = signIn();
  await askedAgain();
  assert.equal(card().fault, 'The page moved to another website, so Brok did not type anything there.');
  assert.deepEqual(site.posted, []);
  const { id } = await asked();
  await reply({ id, act: 'no' });
  assert.match(await answer, /^The user does not want you to sign in at localhost now\. Do not ask again/);
  assert.equal(card().status, 'no');
});

test('a login of another website is refused, and a job that ends takes its question along', async () => {
  const [{ id: login }] = db.signins;
  Logins.OPS['signin-ask']({ id: login, ask: true });
  const { logins } = Logins.OPS['signin-add']({ site: 'example.com', user: 'ada', pass: 'x' });
  const other = logins.find(one => one.site === 'example.com');
  await openOnly(`${HERE}/login`);
  const first = signIn();
  const { id } = await asked();
  await assert.rejects(reply({ id, act: 'go', pick: other.id }), /That login belongs to another website\./);
  const second = signIn();
  assert.equal(await first, 'Replaced by a newer request.');
  await until(() => Attention.listPending().some(pending => pending.id !== id), 'the newer question');
  Logins.cancel('nova');
  assert.equal(await second, 'No longer needed.');
  assert.equal(card().status, 'gone');
  assert.deepEqual(site.posted, []);
});
