import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { startBrok } from '../helpers/brok.mjs';
import { act } from '../helpers/bot-tools.mjs';

const SITE_PORT = 9607;
const SITE = `http://127.0.0.1:${SITE_PORT}`;
const PICTURE = Buffer.concat([Buffer.from('\x89PNG\r\n', 'latin1'), Buffer.alloc(40)]);
const page = head => ({ type: 'text/html', body: `<html><head>${head}</head><body>words</body></html>` });
const DESCRIPTION = '<meta name="description" content="What it is about">';
const PULL = '/hub/repos/northwind/shop';
const pull = more =>
  JSON.stringify({
    title: 'Add a till',
    state: 'open',
    merged: false,
    draft: false,
    additions: 12,
    deletions: 3,
    changed_files: 2,
    head: { sha: 'abc' },
    ...more,
  });
const PAGES = {
  '/article': page(
    `<title>Plain title</title><meta property="og:title" content="A good   title">${DESCRIPTION}<meta property="og:image" content="/picture.png"><link rel="icon" href="/icon.png">`,
  ),
  '/same-words': page(
    '<title>Same words</title><meta name="description" content="Same words"><meta property="og:image" content="/picture.png">',
  ),
  '/bare': page('<title>Only a title</title>'),
  '/wall': page(`<title>Just a moment...</title>${DESCRIPTION}`),
  '/long': page(`<title>Long</title><meta name="description" content="${'word '.repeat(60)}">`),
  '/data': { type: 'application/json', body: '{}' },
  '/picture.png': { type: 'image/png', body: PICTURE },
  '/icon.png': { type: 'image/png', body: PICTURE },
  '/favicon.ico': { type: 'text/html', body: '<svg onload=alert(1)>' },
  [`${PULL}/pulls/7`]: { body: pull() },
  [`${PULL}/pulls/7/files?per_page=100`]: {
    body: JSON.stringify([{ filename: 'till.js', additions: 12, deletions: 3 }]),
  },
  [`${PULL}/commits/abc/check-runs?per_page=100`]: {
    body: JSON.stringify({
      check_runs: [
        { name: 'lint', conclusion: 'success' },
        { name: 'tests', conclusion: 'failure' },
        { name: 'build', conclusion: null },
      ],
    }),
  },
  [`${PULL}/pulls/8`]: { body: pull({ state: 'closed', merged: true, head: { sha: 'def' } }) },
};
let asked = [];
let site;
let brok;

before(async () => {
  site = http.createServer((request, response) => {
    asked.push(request.url);
    const found = PAGES[request.url];
    response.writeHead(found ? 200 : 404, { 'content-type': found?.type ?? 'application/json' });
    response.end(found?.body ?? '{}');
  });
  await new Promise(resolve => site.listen(SITE_PORT, '127.0.0.1', resolve));
  brok = await startBrok(9605, undefined, {
    BROK_WATCH_LOCAL: '1',
    BROK_GH: '/usr/bin/false',
    BROK_HUB: `${SITE}/hub`,
  });
});
after(async () => {
  await brok?.stop();
  site?.close();
});

async function look(...links) {
  asked = [];
  return (await act(brok, 'links', { links })).seen;
}

test('a page shows its title, words and pictures', async () => {
  const link = `${SITE}/article`;
  const { [link]: seen } = await look(link);
  assert.deepEqual(Object.keys(seen), ['title', 'text', 'host', 'pic', 'icon']);
  assert.equal(seen.title, 'A good title');
  assert.equal(seen.text, 'What it is about');
  assert.equal(seen.host, '127.0.0.1');
  assert.match(seen.pic, /^[0-9a-f]{40}$/);
  const picture = await brok.get(`/brok/app/link-picture?k=${seen.pic}`);
  assert.equal(picture.headers.get('content-type'), 'image/png');
  assert.equal(picture.headers.get('x-content-type-options'), 'nosniff');
  assert.deepEqual(Buffer.from(await picture.arrayBuffer()), PICTURE);
});

test('a page is fetched once and kept on disk', async () => {
  await look(`${SITE}/article`);
  assert.deepEqual(asked, []);
  const kept = fs
    .readdirSync(path.join(process.env.BROK_DATA, 'links'))
    .filter(name => name.endsWith('.json'))
    .map(name => JSON.parse(fs.readFileSync(path.join(process.env.BROK_DATA, 'links', name), 'utf8')));
  assert.ok(kept.some(({ at, v }) => at > 0 && v.title === 'A good title'));
});

test('words that only repeat the title are left out, and a favicon that is no picture too', async () => {
  const link = `${SITE}/same-words`;
  const { [link]: seen } = await look(link);
  assert.equal(seen.text, '');
  assert.equal(seen.icon, '');
});

test('a long description is cut', async () => {
  const link = `${SITE}/long`;
  const { [link]: seen } = await look(link);
  assert.ok(seen.text.length <= 220);
  assert.ok(seen.text.endsWith('word…'));
});

test('pages without anything to show give nothing', async () => {
  const links = ['/bare', '/wall', '/data', '/missing'].map(address => SITE + address);
  const seen = await look(...links);
  assert.deepEqual(Object.values(seen), [null, null, null, null]);
});

const NEVER_OPENED = [
  `${SITE}/unsubscribe/1`,
  `${SITE}/login`,
  `${SITE}/page?token=1`,
  `${SITE}/reset-password`,
  `${SITE}/page?to=sam@example.test`,
  `${SITE}/a1b2c3d4e5f6a7b8c9d0e1f2a3b4`,
  `${SITE}/page?${'a=1&'.repeat(40)}`,
  `http://sam:secret@127.0.0.1:${SITE_PORT}/article`,
  `${SITE}/%E0%A4%A`,
  'file:///etc/hosts',
  'not a link',
];
for (const link of NEVER_OPENED)
  test(`never opened by itself: ${link.slice(0, 60)}`, async () => {
    assert.deepEqual(await look(link), { [link]: null });
    assert.deepEqual(asked, []);
  });

test('at most six links are looked at', async () => {
  const links = Array.from({ length: 9 }, (_, index) => `${SITE}/number-${index}`);
  assert.equal(Object.keys(await look(...links)).length, 6);
});

test('a pull request shows its state, files and checks', async () => {
  const link = 'https://github.com/northwind/shop/pull/7';
  const { [link]: seen } = await look(link);
  assert.deepEqual(seen, {
    pr: true,
    repo: 'northwind/shop',
    number: 7,
    title: 'Add a till',
    state: 'open',
    add: 12,
    del: 3,
    count: 2,
    files: [{ path: 'till.js', add: 12, del: 3 }],
    checks: { ok: 1, bad: 1, busy: 1, failed: 'tests' },
  });
});

test('a merged pull request works without its files and checks', async () => {
  const link = 'https://github.com/northwind/shop/pull/8/files';
  const { [link]: seen } = await look(link);
  assert.equal(seen.state, 'merged');
  assert.deepEqual(seen.files, []);
  assert.deepEqual(seen.checks, { ok: 0, bad: 0, busy: 0, failed: '' });
});

test('a pull request nobody can see gives nothing', async () => {
  const link = 'https://github.com/northwind/shop/pull/9';
  assert.deepEqual(await look(link), { [link]: null });
});

test('only pictures Brok kept itself are handed out', async () => {
  for (const key of ['', '../brok-db.json', 'a'.repeat(40)])
    assert.equal((await brok.get(`/brok/app/link-picture?k=${encodeURIComponent(key)}`)).status, 404);
});

test('a picture in a message is fetched by Brok, never by the window', async () => {
  const picture = link => brok.get(`/brok/app/outside-picture?link=${encodeURIComponent(link)}`);
  const shown = await picture(`${SITE}/picture.png`);
  assert.equal(shown.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await shown.arrayBuffer()), PICTURE);
  asked.length = 0;
  assert.equal((await picture(`${SITE}/picture.png`)).status, 200);
  assert.equal((await picture(`${SITE}/picture.png?token=1`)).status, 404);
  assert.equal((await picture(`${SITE}/a1b2c3d4e5f6a7b8c9d0e1f2a3b4.png`)).status, 404);
  assert.deepEqual(asked, []);
  assert.equal((await picture(`${SITE}/article`)).status, 404);
});
test('the window itself may only load pictures from Brok', async () => {
  const rules = (await brok.get('/brok/app')).headers.get('content-security-policy');
  assert.match(rules, /img-src 'self' data: blob:;/);
  assert.match(rules, /media-src 'self' data: blob:;/);
});
