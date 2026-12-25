import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { startFakeX, CLOSED_ID, GONE_ID, WRONG_WRITER_ID } from '../helpers/fake-x.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const SITE_PORT = 9850;
const CHROME_PORT = 9851;
const skip = chromePath ? false : 'Chrome is not installed';
const sandbox = useSandbox({ BROK_X_TEST: `http://127.0.0.1:${SITE_PORT}` });
const { publish, readNumbers, signedInAs } = await import('../../backend/src/modules/x/browser/index.ts');
const { parsePostLink } = await import('../../backend/src/modules/x/links.ts');
const clip = sandbox.addClip('clip.mp4');
let site;
let chrome;
let tabsAtStart;

before(async () => {
  if (skip) return;
  site = await startFakeX(SITE_PORT);
  chrome = await startChrome(CHROME_PORT);
  tabsAtStart = (await chrome.pages()).length;
});
after(async () => {
  await chrome?.close();
  site?.close();
});

const postWith = id => parsePostLink(`${site.url}/northwind/status/${id}`);
const send = options =>
  publish('bot', CHROME_PORT, { me: 'yourname', posts: [{ text: 'hello' }], ...options });

test('a reply keeps its lines and its clip', { skip }, async () => {
  site.reset();
  const text = 'hello there\nsecond line\n\nlast 🎉 "quote"';
  const { ids, me } = await send({ to: postWith('12345'), posts: [{ text, clip }] });
  assert.equal(ids.length, 1);
  assert.equal(me, 'yourname');
  assert.deepEqual(site.posted, [{ text, replyTo: '12345', clip: 'clip.mp4' }]);
});

test('a thread goes out in order', { skip }, async () => {
  site.reset();
  const { ids } = await send({ posts: [{ text: 'one' }, { text: 'two' }, { text: 'three', clip }] });
  assert.equal(ids.length, 3);
  assert.deepEqual(
    site.posted.map(post => post.text),
    ['one', 'two', 'three'],
  );
  assert.equal(site.posted[2].clip, 'clip.mp4');
});

const STOPS = [
  { name: 'the post was deleted', id: GONE_ID, why: 'gone' },
  { name: 'replies are closed', id: CLOSED_ID, why: 'closed' },
  { name: 'the link belongs to somebody else', id: WRONG_WRITER_ID, why: 'fail' },
  { name: 'nobody is signed in', mode: { signedIn: false }, why: 'out' },
  { name: 'X shows a checkpoint', mode: { checkpoint: true }, why: 'check' },
  { name: 'another account is signed in', mode: { handle: 'other' }, why: 'who' },
  { name: 'X thinks it is automated', mode: { answer: 226 }, why: 'check' },
  { name: 'the words were posted before', mode: { answer: 187 }, why: 'fail' },
  { name: 'the post is deleted while writing', mode: { answer: 385 }, why: 'gone' },
  { name: 'the page changes the words', mode: { changesWords: true }, text: 'a cat', why: 'fail' },
];
for (const { name, id = '12345', mode, text = 'hello', why } of STOPS)
  test(`nothing goes out when ${name}`, { skip }, async () => {
    site.reset(mode);
    await assert.rejects(send({ to: postWith(id), posts: [{ text }] }), { why });
    assert.equal(site.posted.length, 0);
  });

test('a click that X ignores counts as not posted', { skip }, async () => {
  site.reset({ ignoresClick: true });
  await assert.rejects(send({ to: postWith('12345') }), { why: 'fail' });
});

test('a dropped connection is reported as unsure', { skip }, async () => {
  site.reset({ answer: 'dropped' });
  await assert.rejects(send({ to: postWith('12345') }), { why: 'unsure' });
});

test('a thread that stops halfway says which posts went out', { skip }, async () => {
  site.reset({ failsOnSecond: true });
  const posts = [{ text: 'one' }, { text: 'two' }];
  await assert.rejects(send({ posts }), error => error.why === 'check' && error.ids.length === 1);
});

test('the numbers and the account can be read', { skip }, async () => {
  site.reset();
  assert.deepEqual(await readNumbers(CHROME_PORT, 'yourname', '500100'), {
    likes: 1312,
    replies: 12,
    views: 41023,
  });
  assert.equal(await signedInAs(CHROME_PORT), '');
});

test('no tab is left open', { skip }, async () => {
  assert.equal((await chrome.pages()).length, tabsAtStart);
});
