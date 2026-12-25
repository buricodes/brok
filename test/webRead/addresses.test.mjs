import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import dns from 'node:dns';
import http from 'node:http';
import zlib from 'node:zlib';
import { syncBuiltinESMExports } from 'node:module';

const PUBLIC = '93.184.216.34';
const LOCAL = 'Brok only watches pages on the internet, not addresses on this computer or home network.';
const NAMES = {
  'shop.example': [PUBLIC],
  'inside.example': ['10.0.0.7'],
  'both.example': [PUBLIC, '127.0.0.1'],
  'mapped.example': ['::ffff:192.168.1.1'],
};
let server;
let port;
const asked = [];

const pages = {
  '/': response => response.writeHead(200, { 'content-type': 'text/html' }).end('<p>Hello</p>'),
  '/to-inside': response => response.writeHead(302, { location: 'http://127.0.0.1:1/' }).end(),
  '/to-inside-name': response => response.writeHead(301, { location: 'http://inside.example/' }).end(),
  '/to-router': response => response.writeHead(307, { location: '//router/' }).end(),
  '/to-file': response => response.writeHead(308, { location: 'file:///etc/passwd' }).end(),
  '/moved': response => response.writeHead(303, { location: '/?here' }).end(),
  '/round': response => response.writeHead(302, { location: '/round' }).end(),
  '/no-place': response => response.writeHead(302).end('nowhere'),
  '/busy': response => response.writeHead(503, { 'retry-after': '30' }).end('busy'),
  '/packed': response =>
    response.writeHead(200, { 'content-encoding': 'gzip' }).end(zlib.gzipSync('packed words')),
  '/squeezed': response =>
    response.writeHead(200, { 'content-encoding': 'br' }).end(zlib.brotliCompressSync('squeezed words')),
  '/old': response =>
    response
      .writeHead(200, { 'content-type': 'text/html' })
      .end(Buffer.from('<meta charset="iso-8859-1">caf\xe9', 'latin1')),
  '/odd': response =>
    response.writeHead(200, { 'content-type': 'text/html; charset=made-up' }).end('odd words'),
  '/huge': response => response.writeHead(200).end(Buffer.alloc(4e6 + 1)),
  '/cut': response => response.destroy(),
};

before(async () => {
  server = http.createServer((request, response) => {
    asked.push([request.headers.host.replace(/:\d+$/, ''), request.url, request.headers['accept-language']]);
    (pages[request.url] ?? pages['/'])(response);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  ({ port } = server.address());
  dns.lookup = (host, options, done) => {
    const found = NAMES[host];
    if (!found) return done(Object.assign(new Error('unknown'), { code: 'ENOTFOUND' }));
    return done(
      null,
      found.map(address => ({ address, family: address.includes(':') ? 6 : 4 })),
    );
  };
  const reallyGet = http.get;
  http.get = (url, options, answer) => {
    const lookup = (host, given, done) =>
      options.lookup(host, given, error =>
        error ? done(error) : done(null, [{ address: '127.0.0.1', family: 4 }]),
      );
    return reallyGet(url, { ...options, lookup, port }, answer);
  };
  syncBuiltinESMExports();
});
after(() => {
  server.closeAllConnections();
  server.close();
});
const { clean, fetched, get, isPrivate, refuseSites } =
  await import('../../backend/src/modules/webRead/index.ts');

const refusal = (link, kind, message) =>
  assert.throws(
    () => clean(link),
    error => {
      assert.deepEqual([link, error.kind, error.message], [link, kind, message]);
      return true;
    },
  );
const failure = (link, kind, message) =>
  assert.rejects(get(link), error => {
    assert.deepEqual([link, error.kind, error.message], [link, kind, message]);
    return true;
  });

test('addresses inside a home or computer are private', () => {
  const inside = `0.0.0.0 0.1.2.3 10.1.2.3 100.64.0.1 100.127.255.255 127.0.0.1 127.9.9.9 169.254.169.254
    172.16.0.1 172.31.255.255 192.0.0.8 192.168.0.1 198.18.0.1 198.19.255.255 224.0.0.1 255.255.255.255
    :: ::1 fc00::1 fdff::1 fe80::1 febf::1 ff02::1 64:ff9b::a00:1 2002:a00:1::
    ::ffff:127.0.0.1 ::FFFF:10.0.0.1 ::ffff:7f00:1 ::ffff:5db8:d822`.split(/\s+/);
  const outside = `1.1.1.1 9.255.255.255 11.0.0.0 100.63.255.255 100.128.0.0 172.15.0.1 172.32.0.1
    192.0.1.0 198.17.0.1 198.20.0.1 223.255.255.255 ::ffff:1.1.1.1 2001:db8::1 2606:4700::1 fec0::1`.split(
    /\s+/,
  );
  assert.deepEqual(
    inside.filter(address => !isPrivate(address)),
    [],
  );
  assert.deepEqual(outside.filter(isPrivate), []);
});

test('links to this computer or the home network are refused', () => {
  for (const link of [
    'localhost',
    'http://localhost:3000/x',
    'http://127.0.0.1',
    'http://2130706433/',
    'http://0x7f.1/',
    'http://[::1]/',
    'http://[::ffff:127.0.0.1]/',
    'http://192.168.0.1:80',
    'router',
    'http://printer.local',
    'http://db.internal/',
    'nas.lan',
    'hub.home',
    'app.localhost',
  ])
    refusal(link, 'local', LOCAL);
});

test('what is not a web link is refused', () => {
  const only = 'Only normal web links can be watched.';
  for (const link of ['ftp://a.example', 'file:///etc/passwd', 'javascript:alert(1)', 'data:text/html,x'])
    refusal(link, 'link', only);
  refusal('https://sam:secret@a.example', 'link', only);
  for (const link of ['', null, 'https://', 'http://a b'])
    refusal(link, 'link', 'That does not look like a link.');
});

test('links are made whole', () => {
  assert.equal(clean(' shop.example/a ').href, 'https://shop.example/a');
  assert.equal(clean('shop.example:8080/a').href, 'https://shop.example:8080/a');
  assert.equal(clean('HTTP://Shop.Example').href, 'http://shop.example/');
});

test('sites the user blocked are refused before anything else', () => {
  refuseSites(host => host === 'bad.example' || host === 'localhost');
  refusal('https://www.bad.example/x', 'blocked', 'You told Brok that no Bot may open www.bad.example.');
  refusal('http://localhost', 'blocked', 'You told Brok that no Bot may open localhost.');
  refuseSites(() => false);
});

test('names that lead inside are refused, also when only one address does', async () => {
  asked.length = 0;
  for (const name of ['inside', 'both', 'mapped']) await failure(`http://${name}.example/`, 'local', LOCAL);
  assert.deepEqual(asked, []);
  await failure('http://nobody.example/', 'offline', 'The page could not be reached.');
});

test('a page cannot send Brok inside', async () => {
  for (const place of ['to-inside', 'to-inside-name', 'to-router'])
    await failure(`http://shop.example/${place}`, 'local', LOCAL);
  await failure('http://shop.example/to-file', 'link', 'Only normal web links can be watched.');
});

test('a page is read whole', async () => {
  const page = await get('http://shop.example/');
  assert.deepEqual(page, {
    url: 'http://shop.example/',
    status: 200,
    type: 'text/html',
    wait: 0,
    disposition: '',
    text: '<p>Hello</p>',
  });
  assert.deepEqual(asked.at(-1), ['shop.example', '/', 'en-GB,en;q=0.9']);
  assert.equal((await get('http://shop.example/moved')).url, 'http://shop.example/?here');
  assert.equal((await get('http://shop.example/packed')).text, 'packed words');
  assert.equal((await get('http://shop.example/squeezed')).text, 'squeezed words');
  assert.equal((await get('http://shop.example/old')).text, '<meta charset="iso-8859-1">café');
  assert.equal((await get('http://shop.example/odd')).text, 'odd words');
  assert.deepEqual(await fetched('http://shop.example/busy'), {
    url: 'http://shop.example/busy',
    status: 503,
    type: '',
    wait: 30,
    disposition: '',
    body: Buffer.from('busy'),
  });
  assert.equal((await get('http://shop.example/no-place')).status, 302);
});

test('pages that go wrong', async () => {
  const round = 'The page keeps sending visitors somewhere else.';
  await failure('http://shop.example/round', 'fail', round);
  await failure('http://shop.example/huge', 'big', 'That page is too big to watch.');
  await failure('http://shop.example/cut', 'fail', 'The page did not answer.');
});
