import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { chromePath, startChrome } from '../helpers/chrome.mjs';
import { ORDER_STEPS, writeOrderPage } from '../helpers/order-page.mjs';
import { chatRow, useSandbox } from '../helpers/sandbox.mjs';

const CHROME_PORT = 9971;
const hasEncoder = spawnSync('ffmpeg', ['-version']).status === 0;
const skip = chromePath && hasEncoder ? false : 'Chrome or ffmpeg is not installed';
const sandbox = useSandbox({ BROK_FILM_PORT: String(CHROME_PORT) });
const cutOff = {
  type: 'film-card',
  film: { status: 'filming', title: 'Old', parts: [{ title: 'One' }], at: 0 },
};
sandbox.writeDatabase({
  agents: {
    brok: { id: 'brok', name: 'Brok', kind: 1 },
    forge: { id: 'forge', name: 'Forge', kind: 1, avatarShape: 'heart', faceColor: 'orange' },
  },
  settings: { mainAgentId: 'brok' },
  transcripts: { brok: [chatRow('row1', { kind: 'send-message', message: cutOff })], forge: [] },
});
const { db } = await import('../../backend/src/lib/store.ts');
const { TOOLS, OPS, promptNote } = await import('../../backend/src/modules/film/index.ts');
const { stop } = await import('../../backend/src/modules/film/shoot.ts');
const { readPlan } = await import('../../backend/src/modules/film/plan.ts');
const { readAddress, serveFolder, openPlace } = await import('../../backend/src/modules/film/place.ts');
const { Camera, shotList } = await import('../../backend/src/modules/film/camera.ts');
const [{ run: film }] = TOOLS;
const title = 'Order bread';
const good = writeOrderPage(path.join(sandbox.folder, 'bots/forge/shop'));
const bad = writeOrderPage(path.join(sandbox.folder, 'bots/forge/broken'), { broken: true });
const cards = () => db.transcripts.forge.map(row => row.body.message?.film).filter(Boolean);
let chrome;
let tabsAtStart;

before(async () => {
  if (skip) return;
  chrome = await startChrome(CHROME_PORT);
  tabsAtStart = (await chrome.pages()).length;
});
after(() => chrome?.close());

test('a film Brok was closed in does not hang for ever', () => {
  assert.equal(db.transcripts.brok[0].body.message.film.status, 'stopped');
});

test('a film needs a check at the end and steps Brok knows', () => {
  const plan = steps => () => readPlan({ title, steps });
  assert.throws(plan([]), /between 1 and 8/);
  assert.throws(plan([{ title: 'A', do: [{ click: 'B' }] }]), /must check the result/);
  assert.throws(plan([{ title: 'A', do: [{ drag: 'B' }] }]), /does not know/);
  assert.throws(plan([{ title: 'A', do: [{ type: 'B' }] }]), /which field/);
  assert.throws(plan([{ title: '', do: [{ see: 'B' }] }]), /short title/);
});

test('only the Bot’s own pages and public websites can be filmed', async () => {
  assert.equal(readAddress('localhost:3000/shop').port, 3000);
  assert.equal(readAddress('http://127.0.0.1:3000').link, 'http://localhost:3000/');
  assert.equal(readAddress('https://example.com/a').port, 0);
  assert.throws(() => readAddress('http://192.168.1.1/'));
  assert.throws(() => readAddress('file:///etc/passwd'));
  const computer = { isListening: async () => true };
  await assert.rejects(
    openPlace(computer, 'forge', { url: 'http://localhost:8799/brok/app' }),
    /belongs to Brok/,
  );
  await assert.rejects(openPlace(computer, 'forge', { url: 'http://localhost:9223' }), /belongs to Brok/);
  await assert.rejects(openPlace(computer, 'forge', { file: '/nothing/here.html' }), /no web page/);
  await assert.rejects(openPlace(computer, 'forge', {}), /Pass url/);
});

test('the folder of a page is served without hidden files or a way out', async () => {
  const folder = path.dirname(good);
  fs.writeFileSync(path.join(folder, '.env'), 'KEY=1');
  fs.writeFileSync(path.join(sandbox.folder, 'outside.txt'), 'no');
  fs.symlinkSync(path.join(sandbox.folder, 'outside.txt'), path.join(folder, 'link.txt'));
  const site = await serveFolder(fs.realpathSync(folder));
  const status = async address => (await fetch(`http://127.0.0.1:${site.port}${address}`)).status;
  assert.equal(await status('/'), 200);
  assert.equal(await status('/.env'), 404);
  assert.equal(await status('/%2e%2e%2foutside.txt'), 404);
  assert.equal(await status('/link.txt'), 404);
  assert.equal(await status('/%E0%A4%A'), 404);
  site.close();
});

test('long still moments are shortened and the parts still fit', () => {
  const camera = new Camera({}, '');
  camera.frames = [0, 1, 2, 12, 13].map(at => ({ name: `${at}.jpg`, at }));
  camera.endedAt = 14;
  const { shots, seconds, toFilm } = camera.timeline(1);
  assert.equal(shots[0].name, '1.jpg');
  assert.equal(Number(seconds.toFixed(1)), 5.2);
  assert.equal(Number(toFilm(12).toFixed(1)), 3.2);
  assert.match(shotList(shots), /file '13.jpg'\nduration 1.0000\nfile '13.jpg'\n$/);
});

test('a page that works becomes a film', { skip }, async () => {
  const answer = await film('forge', { title, file: good, steps: ORDER_STEPS });
  assert.match(answer, /The film is in this chat/);
  const card = cards().at(-1);
  assert.equal(card.status, 'ready');
  assert.equal(card.parts[0].from, 0);
  assert.ok(card.parts[1].from > 0.5 && card.parts[1].from < card.seconds);
  const size = execFileSync('ffprobe', [
    ...['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height:format=duration'],
    ...['-of', 'csv=p=0', card.file],
  ]).toString();
  const [width, height, seconds] = size.trim().split(/[\n,]/).map(Number);
  assert.deepEqual([width, height], [1280, 800]);
  assert.ok(Math.abs(seconds - card.seconds) < 0.5, `${seconds} and ${card.seconds}`);
  assert.equal((await chrome.pages()).length, tabsAtStart);
});

test('a page that fails gives a reason, then the same card gets the film', { skip }, async () => {
  const before = cards().length;
  const answer = await film('forge', { title: 'Second try', file: bad, steps: ORDER_STEPS });
  assert.match(answer, /stopped at step 2 \(Send the order\)/);
  assert.match(answer, /orders is not a list/);
  assert.match(answer, /\[\[image:.+forge\.jpg\]\]/);
  assert.equal(cards().at(-1).status, 'stopped');
  assert.match(cards().at(-1).why, /never appeared/);
  await film('forge', { title: 'Second try', file: good, steps: ORDER_STEPS });
  assert.equal(cards().length, before + 1);
  assert.equal(cards().at(-1).status, 'ready');
  assert.equal(cards().at(-1).turn, 2);
});

test('a button that is missing or switched off is named', { skip }, async () => {
  const click = name => [{ title: 'Press', do: [{ click: name }, { see: 'x' }] }];
  const missing = await film('forge', { title: 'A', file: good, steps: click('Buy now') });
  assert.match(missing, /Nothing on the page fits “Buy now”.*“add sourdough”/);
  const off = await film('forge', { title: 'B', file: good, steps: click('Pay later') });
  assert.match(off, /stayed disabled/);
});

test('a server that is not running is said plainly', { skip }, async () => {
  const answer = await film('forge', { title: 'C', url: 'http://localhost:1', steps: ORDER_STEPS });
  assert.match(answer, /There is no film.*(did not open|Not allowed)/);
});

test('pressing Stop ends the film', { skip }, async () => {
  const filming = film('forge', { title: 'D', file: good, steps: ORDER_STEPS });
  await new Promise(resolve => setTimeout(resolve, 2500));
  await assert.rejects(
    Promise.reject(
      await film('forge', { title: 'E', file: good, steps: ORDER_STEPS }).then(text => new Error(text)),
    ),
    /already filming/,
  );
  stop('forge');
  assert.match(await filming, /The user stopped the film/);
});

test('the choice of when to film reaches the Bot', async () => {
  const request = { title, file: good, steps: ORDER_STEPS };
  assert.match(promptNote('forge'), /before you say it is done/);
  OPS['film-how']({ agentId: 'forge', how: 'ask' });
  assert.match(promptNote('forge'), /only when the user asks/);
  OPS['film-how']({ agentId: 'forge', how: 'never' });
  assert.equal(promptNote('forge'), '');
  await assert.rejects(film('forge', request), /switched films off/);
  OPS['film-how']({ agentId: 'forge', how: 'auto' });
});
