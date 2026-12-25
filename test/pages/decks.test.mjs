import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { useSandbox } from '../helpers/sandbox.mjs';

const DOT = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const sandbox = useSandbox({ BROK_NOTCH_URL: 'http://127.0.0.1:1' });
sandbox.writeDatabase({
  agents: {
    brok: { id: 'brok', name: 'Brok', kind: 1 },
    nova: { id: 'nova', name: 'Nova', kind: 1 },
  },
  settings: { mainAgentId: 'brok' },
  transcripts: { brok: [], nova: [] },
});
const { db } = await import('../../backend/src/lib/store.ts');
const { TOOLS, OPS } = await import('../../backend/src/modules/pages/index.ts');
const run = (name, input) => TOOLS.find(tool => tool.name === name).run('nova', input);
const make = async (slides, more = {}) =>
  /id (pg_\w+)/.exec(await run('make_deck', { title: 'Tea', slides, ...more }))[1];
const refuses = (slides, reason) => assert.rejects(async () => make(slides), reason);
const slidesOf = id => OPS.deck({ id }).slides;

const TABLE = { head: ['Place', 'Cost'], rows: [['Hall', '£12'], ['Shop']], mark: 1 };
const BARS = { labels: ['May', 'June'], values: ['3', 4], unit: '£', mark: 1 };
const EVERY_KIND = [
  { title: 'Tea for two', text: 'A plan', picture: 'images/HALL.png' },
  { title: 'Ada', quote: 'Tea first', text: 'Baker' },
  { title: 'The hall costs least', table: TABLE, text: 'Per month' },
  { title: 'June sold more', bars: BARS },
  { title: 'What to buy', points: ['Leaves', 'Milk'], picture: 'hall.png', alt: 'A hall', note: 'Slowly' },
  { title: 'Next', text: 'One\nTwo' },
];

before(() => {
  const folder = path.join(sandbox.folder, 'bots/nova');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'hall.png'), DOT);
});

test('slides are checked, tidied and stored', async () => {
  const id = await make(JSON.stringify(EVERY_KIND), { images: { 'Hall.png': 'hall.png' }, look: 'night' });
  assert.equal(db.pages[id].deck, 'night');
  assert.equal(db.pages[id].slides, 6);
  assert.deepEqual(slidesOf(id), [
    { title: 'Tea for two', text: 'A plan', picture: 'hall.png' },
    { title: 'Ada', text: 'Baker', quote: 'Tea first' },
    {
      title: 'The hall costs least',
      text: 'Per month',
      table: {
        head: ['Place', 'Cost'],
        rows: [
          ['Hall', '£12'],
          ['Shop', ''],
        ],
        mark: 1,
      },
    },
    {
      title: 'June sold more',
      bars: { labels: ['May', 'June'], values: [3, 4], unit: '£', mark: 1 },
    },
    {
      title: 'What to buy',
      points: ['Leaves', 'Milk'],
      picture: 'hall.png',
      alt: 'A hall',
      note: 'Slowly',
    },
    { title: 'Next', text: 'One\nTwo' },
  ]);
  const stored = fs.readFileSync(path.join(sandbox.folder, 'pages', id, 'v1.json'), 'utf8');
  assert.equal(stored, JSON.stringify(slidesOf(id), null, 1));
  assert.deepEqual(db.transcripts.nova.at(-1).body.message.card.first, slidesOf(id)[0]);
});

test('slides that would not read well are refused with a reason', async () => {
  await refuses([], /at least one slide/);
  await refuses(Array(41).fill({ title: 'A' }), /up to 40 slides/);
  await refuses([null], /Slide 1 is not an object/);
  await refuses([{ text: 'A' }], /Slide 1 needs a title/);
  await refuses([{ title: 'x'.repeat(111) }], /the title is too long\. Keep it under 110 characters/);
  await refuses([{ title: 'A', text: 'x'.repeat(601) }], /too much text/);
  await refuses([{ title: 'A', points: Array(8).fill('b') }], /more than seven points/);
  await refuses([{ title: 'A', table: { head: ['a'], rows: [] } }], /a table has head/);
  await refuses([{ title: 'A', bars: { labels: ['a'], values: [1, 2] } }], /the same number of values/);
  await refuses([{ title: 'A', points: ['b'], table: TABLE }], /has a table and points/);
  await refuses([{ title: 'A', picture: 'none.png' }], /none\.png, which is not in images/);
});

test('a deck is changed slide by slide, in order', async () => {
  const id = await make([{ title: 'One', text: 'a' }, { title: 'Two' }, { title: 'Three' }]);
  const titles = () => slidesOf(id).map(slide => slide.title);
  const edit = (edits, more) => run('edit_deck', { id, edits, ...more });
  await edit([
    { slide: 3, do: 'move', to: 1 },
    { slide: 0, do: 'add', content: { title: 'Zero' } },
    { slide: 4, do: 'remove' },
    { slide: 3, do: 'set', content: { title: 'First', text: null } },
  ]);
  assert.deepEqual(titles(), ['Zero', 'Three', 'First']);
  assert.equal(slidesOf(id)[2].text, undefined);
  await assert.rejects(async () => edit([{ slide: 9, do: 'remove' }]), /There is no slide 9/);
  await assert.rejects(async () => edit(undefined), /Nothing would change/);
  assert.match(await edit(undefined, { look: 'magazine' }), /3 slides in the look magazine/);
  assert.equal(db.pages[id].versions.at(-1).what, 'Changed');
  await assert.rejects(async () => run('edit_page', { id, html: 'x' }), /change it with edit_deck/);
});

test('the look is changed without a new version', async () => {
  const id = await make([{ title: 'One' }]);
  assert.deepEqual(OPS['deck-look']({ id, look: 'night' }), { ok: true });
  assert.deepEqual(OPS.deck({ id }), { slides: [{ title: 'One' }], look: 'night', v: 1 });
  assert.throws(() => OPS['deck-look']({ id, look: 'neon' }), /Unknown look/);
});

for (const look of ['calm', 'magazine', 'night'])
  test(`a deck in the look ${look} is saved for PowerPoint`, async () => {
    const id = await make(EVERY_KIND, { images: { 'hall.png': 'hall.png' }, look });
    const saved = await OPS['page-export']({ id, as: 'pptx' });
    assert.equal(saved.said, 'Saved to Downloads for PowerPoint');
    assert.match(saved.name, /^Tea( \d)?\.pptx$/);
    const read = name => execFileSync('unzip', ['-p', saved.path, name], { encoding: 'utf8' });
    const slide = number => read(`ppt/slides/slide${number}.xml`);
    assert.match(slide(1), /Tea for two/);
    assert.match(slide(1), /<p:pic>/);
    assert.match(slide(2), /“Tea first”/);
    assert.match(slide(2), /Ada, Baker/);
    assert.match(slide(3), /£12/);
    assert.match(read('ppt/charts/chart*.xml').replace(/&quot;/g, '"'), /"£"#,##0\.##/);
    assert.match(slide(5), /Leaves/);
    assert.match(read('ppt/notesSlides/notesSlide5.xml'), /Slowly/);
    assert.equal(slide(1).includes('alpha val="55000"'), look === 'night', 'only night darkens the picture');
  });

test('without the Mac app a deck cannot become a PDF', async () => {
  const id = await make([{ title: 'One' }]);
  await assert.rejects(OPS['page-export']({ id, as: 'pdf' }), /could not reach its app|need the Mac app/);
  await assert.rejects(OPS['page-export']({ id, as: 'exe' }), /Unknown kind of file/);
});
