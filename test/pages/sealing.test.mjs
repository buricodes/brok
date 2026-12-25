import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';

const PORT = 9620;
const HOST = `http://127.0.0.1:${PORT}`;
const HTML = '<h1>Tea</h1><img src="images/a.png"><a href="https://example.com/x?a=1&amp;b=2">more</a>';
const stored = (id, more = {}) => ({
  id,
  agentId: 'nova',
  title: `Page <${id}>`,
  createdAt: 1,
  versions: [
    { v: 1, at: 1, what: 'First version' },
    { v: 2, at: 2, what: 'Changed' },
  ],
  sources: [],
  every: 5,
  v: 2,
  at: 2,
  ...more,
});
let brok;
let folder;

before(async () => {
  const pages = {
    pg_a: stored('pg_a', { images: ['a.png'], sources: [{ name: 'plans', brok: 'routines' }] }),
    pg_deck: stored('pg_deck', { deck: 'calm', slides: 1, at: 3 }),
    pg_gone: stored('pg_gone', { agentId: 'removed' }),
  };
  brok = await startBrok(PORT, { ...TEAM, pages });
  folder = path.join(process.env.BROK_DATA, 'pages');
  const put = (name, content) => {
    fs.mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    fs.writeFileSync(path.join(folder, name), content);
  };
  put('pg_a/v1.html', '<h1>Old</h1>');
  put('pg_a/v2.html', HTML);
  put('pg_a/images/a.png', 'picture');
  put('pg_a/images/secret.png', 'not listed');
  put('pg_a/look.jpg', 'look');
  put(
    'pg_a/data.json',
    JSON.stringify({ plans: { value: '</script>\u2028', at: 1, tried: Date.now(), sig: 'x' } }),
  );
  put('pg_a/state.json', JSON.stringify({ tea: true }));
  put('pg_deck/v1.json', JSON.stringify([{ title: 'Old deck' }]));
  put('pg_deck/v2.json', JSON.stringify([{ title: 'Tea <b>' }]));
});
after(() => brok.stop());

const frame = query => brok.get(`/brok/app/page-frame?${query}`);
const ask = async (name, body) => (await brok.post(`/brok/app/${name}`, body)).json();

test('a page is sealed off from the internet and from the window', async () => {
  const response = await frame('id=pg_a');
  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get('content-security-policy'),
    `sandbox allow-scripts allow-forms; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob: ${HOST}/brok/app/page-image/pg_a/; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors ${HOST}`,
  );
  const rest = ['cache-control', 'x-content-type-options', 'x-dns-prefetch-control', 'referrer-policy'];
  assert.deepEqual(
    rest.map(name => response.headers.get(name)),
    ['no-store', 'nosniff', 'off', 'no-referrer'],
  );
  const html = await response.text();
  assert.ok(html.includes(`<img src="${HOST}/brok/app/page-image/pg_a/a.png">`));
  assert.ok(
    html.includes(
      'window.__brok={"key":"pg_a","data":{"plans":{"value":"\\u003c/script>\\u2028","at":1}},"state":{"tea":true}};',
    ),
  );
  assert.equal(html.includes('@page{size:A4'), false);
  assert.ok((await (await frame('id=pg_a&print=1')).text()).includes('@page{size:A4'));
  assert.match(await (await frame('id=pg_a&v=1')).text(), /<h1>Old<\/h1>/);
});

test('slides are sealed off without any scripts', async () => {
  const response = await frame('id=pg_deck&look=night');
  assert.equal(
    response.headers.get('content-security-policy'),
    `sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src ${HOST}/brok/app/page-image/pg_deck/; frame-ancestors ${HOST}`,
  );
  const html = await response.text();
  assert.ok(html.startsWith('<!doctype html><html lang="en"><meta charset="utf-8"><title>Page  pg_deck>'));
  assert.match(html, /l-night/);
  assert.match(html, /Tea &lt;b&gt;/);
  assert.match(html, /@page\{size:1280px 720px/);
  assert.match(await (await frame('id=pg_deck&look=neon')).text(), /class="dsl l-calm/);
  assert.match(await (await frame('id=pg_deck&grid=1')).text(), /repeat\(3,1fr\)/);
  assert.match(await (await frame('id=pg_deck&w=1920')).text(), /width:1920px!important;height:1080px/);
});

test('a page that is gone says so', async () => {
  for (const query of ['id=pg_none', 'id=pg_a&v=9', '']) {
    const response = await frame(query);
    assert.equal(response.status, 404);
    assert.equal(await response.text(), 'That page is not there any more.');
  }
});

test('only pictures the page lists are served', async () => {
  const picture = await brok.get('/brok/app/page-image/pg_a/a.png');
  assert.equal(picture.headers.get('content-type'), 'image/png');
  assert.equal(
    picture.headers.get('content-security-policy'),
    "default-src 'none'; style-src 'unsafe-inline'",
  );
  assert.equal(await picture.text(), 'picture');
  for (const name of ['pg_a/secret.png', 'pg_a/..%2Fstate.json', 'pg_none/a.png', 'pg_a'])
    assert.equal((await brok.get(`/brok/app/page-image/${name}`)).status, 404, name);
  assert.equal(await (await brok.get('/brok/app/page-look?id=pg_a')).text(), 'look');
  assert.equal((await brok.get('/brok/app/page-look?id=pg_deck')).status, 404);
});

test('the list holds the pages of Bots that are still there', async () => {
  const { list } = await ask('pages', {});
  assert.deepEqual(
    list.map(page => page.id),
    ['pg_deck', 'pg_a'],
  );
  assert.deepEqual(list[0], {
    id: 'pg_deck',
    agentId: 'nova',
    title: 'Page <pg_deck>',
    v: 2,
    at: 3,
    look: 0,
    createdAt: 1,
    sources: [],
    every: 5,
    versions: [
      { v: 2, at: 2, what: 'Changed' },
      { v: 1, at: 1, what: 'First version' },
    ],
    deck: 'calm',
    slides: 1,
    first: { title: 'Tea <b>' },
  });
});

test('what a page keeps is stored, within limits', async () => {
  assert.deepEqual(await ask('page-save', { id: 'pg_a', key: 'milk', value: [1] }), { ok: true });
  const kept = JSON.parse(fs.readFileSync(path.join(folder, 'pg_a/state.json'), 'utf8'));
  assert.deepEqual(kept, { tea: true, milk: [1] });
  assert.match((await ask('page-save', { id: 'pg_a', key: '__proto__', value: 1 })).error, /Unknown key/);
  const tooMuch = await ask('page-save', { id: 'pg_a', key: 'a', value: 'x'.repeat(400_000) });
  assert.match(tooMuch.error, /no room to keep more/);
});

test('a link the page does not hold is marked as unknown', async () => {
  const link = url => ask('page-link', { id: 'pg_a', url });
  assert.deepEqual(await link('https://example.com/x?a=1&b=2'), { known: true, host: 'example.com' });
  assert.deepEqual(await link('https://evil.example/'), { known: false, host: 'evil.example' });
  assert.match((await link('javascript:alert(1)')).error, /cannot be opened/);
});

test('a page is renamed, put back and removed', async () => {
  assert.equal((await ask('page-name', { id: 'pg_a', title: ' Cups ' })).title, 'Cups');
  assert.equal((await ask('page-name', { id: 'pg_a', title: '' })).title, 'Cups');
  const back = await ask('page-back', { id: 'pg_a', v: 1 });
  assert.equal(back.v, 3);
  assert.equal(back.versions[0].what, 'Back to version 1');
  assert.equal(fs.readFileSync(path.join(folder, 'pg_a/v3.html'), 'utf8'), '<h1>Old</h1>');
  assert.match((await ask('page-back', { id: 'pg_a', v: 9 })).error, /not kept any more/);
  assert.deepEqual(await ask('page-remove', { id: 'pg_a' }), { ok: true });
  assert.equal(fs.existsSync(path.join(folder, 'pg_a')), false);
  assert.match((await ask('page-remove', { id: 'pg_a' })).error, /not there any more/);
});

test('nothing went wrong on the way', () => assert.deepEqual(brok.problems, []));
