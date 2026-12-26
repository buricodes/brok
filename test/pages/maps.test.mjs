import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startFakeMaps } from '../helpers/fake-maps.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const PORT = 9888;
const sandbox = useSandbox({
  BROK_MAPS: `http://127.0.0.1:${PORT}`,
  BROK_PORT: '9889',
  BROK_NOTCH_URL: 'http://127.0.0.1:1',
});
sandbox.writeDatabase({
  agents: { nova: { id: 'nova', name: 'Nova', kind: 1 } },
  settings: { mainAgentId: 'nova' },
  transcripts: { nova: [] },
});
const { db } = await import('../../backend/src/lib/store.ts');
const { TOOLS, OPS } = await import('../../backend/src/modules/pages/index.ts');
const { drawPage } = await import('../../backend/src/modules/pages/frame.ts');
const run = (name, input) => TOOLS.find(tool => tool.name === name).run('nova', input);
const HTML = '<h1>Trip</h1><div data-map="trip"></div>';
const flat = { name: 'Flat', address: 'Rua das Flores 71, Lisbon', time: '9:30' };
const corner = { name: 'Corner', address: 'Old Corner, Lisbon' };
const make = (stops, html = HTML) =>
  run('make_page', { title: 'Trip', html, maps: { trip: [{ name: 'Friday', stops }] } });
let maps;

before(async () => (maps = await startFakeMaps(PORT)));
after(() => maps.stop());

test('a map is looked up once and kept with the page', async () => {
  await make([flat, corner]);
  const [page] = Object.values(db.pages);
  const kept = JSON.parse(fs.readFileSync(path.join(sandbox.folder, 'pages', page.id, 'maps1.json')));
  const [day] = kept.trip;
  assert.deepEqual([day.name, day.stops[0].time, day.walks.length], ['Friday', '09:30', 1]);
  assert.ok(day.walks[0].path.length > 1);
  assert.ok(page.images.length > 5 && page.images.every(name => /^map-\d+-\d+-\d+\.png$/.test(name)));
  const drawn = drawPage(page, HTML, { host: 'http://brok', isPrint: false });
  assert.match(drawn, /"maps":\{"trip"/);
  assert.match(drawn, new RegExp(`"pictures":"http://brok/brok/app/page-image/${page.id}/"`));
  assert.ok(!drawn.includes('openstreetmap.org'));
});

test('a page stays light until it is switched back', () => {
  const [page] = Object.values(db.pages);
  const drawn = isPrint => drawPage(page, HTML, { host: '', isPrint });
  assert.doesNotMatch(drawn(true), /<html[^>]*data-light/);
  OPS['page-light']({ id: page.id, isLight: true });
  assert.match(drawn(true), /<html[^>]*data-light/);
  assert.match(drawn(true), /background:#faf9f7/);
  OPS['page-light']({ id: page.id, isLight: 'yes' });
  assert.doesNotMatch(drawn(false), /<html[^>]*data-light/);
});

test('what cannot be a map is said before anything is made', async () => {
  const count = Object.keys(db.pages).length;
  await assert.rejects(make([flat], '<h1>No place for it</h1>'), /data-map="trip"/);
  await assert.rejects(make([]), /1 to 8 stops/);
  await assert.rejects(make([{ name: 'Nowhere' }]), /needs its full address/);
  await assert.rejects(make([{ name: 'X', address: 'Unknown Street 9' }]), /was not found on the map/);
  assert.equal(Object.keys(db.pages).length, count);
});

const edit = more => run('edit_page', { id: Object.keys(db.pages)[0], ...more });
const daysOf = version => {
  const [page] = Object.values(db.pages);
  return JSON.parse(
    fs.readFileSync(path.join(sandbox.folder, 'pages', page.id, `maps${version}.json`)),
  ).trip.map(({ name }) => name);
};

test('a refused edit changes nothing', async () => {
  const [page] = Object.values(db.pages);
  const maps = { trip: [{ name: 'Sunday', stops: [{ name: 'X', address: 'Unknown Street 10' }] }] };
  await assert.rejects(edit({ title: 'New name', refresh_minutes: 60, maps }), /was not found/);
  assert.deepEqual([page.title, page.v, daysOf(1)], ['Trip', 1, ['Friday']]);
});

test('two edits at once both stay, and going back brings the old map', async () => {
  const maps = { trip: [{ name: 'Saturday', stops: [flat] }] };
  await Promise.all([
    edit({ maps }),
    edit({ edits: [{ find: '<h1>Trip</h1>', replace: '<h1>Our trip</h1>' }] }),
  ]);
  const [page] = Object.values(db.pages);
  const content = version =>
    fs.readFileSync(path.join(sandbox.folder, 'pages', page.id, `v${version}.html`), 'utf8');
  assert.match(content(page.v), /Our trip/);
  assert.deepEqual(daysOf(page.v), ['Saturday']);
  OPS['page-back']({ id: page.id, v: 1 });
  assert.deepEqual(daysOf(page.v), ['Friday']);
});

test('a map service that is away is not blamed on the address', async () => {
  maps.stop();
  await assert.rejects(make([{ name: 'New', address: 'Another Street 1' }]), /does not answer just now/);
});
