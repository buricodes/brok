import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startFakeNotch } from '../helpers/fake-notch.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const NOTCH_PORT = 9681;
const sandbox = useSandbox({ BROK_NOTCH_URL: `http://127.0.0.1:${NOTCH_PORT}` });
sandbox.writeDatabase({
  agents: { brok: { id: 'brok', name: 'Brok', kind: 1 }, nova: { id: 'nova', name: 'Nova', kind: 1 } },
  settings: { mainAgentId: 'brok' },
});
const { TOOLS, cardNote, cardState, cleanCard, putCard } =
  await import('../../backend/src/modules/mac/index.ts');
const run = (name, input, bot = 'brok') => TOOLS.find(tool => tool.name === name).run(bot, input);
const shown = [];
let notch;

before(async () => {
  notch = await startFakeNotch(NOTCH_PORT, sandbox.folder);
  notch.answers['/hands'] = ({ op, args }) => {
    if (op !== 'card') return { ok: true };
    shown.push(args.card);
    return args.card.title === 'Broken' ? { error: 'No room.' } : { ok: true };
  };
});
after(() => notch.stop());

test('there is nothing to say or change before a card is up', () => {
  assert.equal(cardNote(), '');
  assert.equal(cardState({ id: 'x' }), false);
  assert.equal(run('edit_card', { add: ['x'] }), 'There is no card up right now. Use show_card.');
});

test('a card keeps to its limits and leaves out what it cannot show', () => {
  const long = 'word '.repeat(400);
  const card = cleanCard({
    title: `  ${long}`,
    text: ` ${long}\n`,
    takeaway: long,
    metrics: [
      { label: 'Rent', value: 42 },
      { label: 'x' },
      null,
      { label: 'A', value: 1, note: long },
      {},
      {},
    ],
    items: [
      'plain',
      { text: 'open', done: false, do: { label: 'Do it', send: 'Please do' } },
      { text: 'half', done: 'yes', do: { label: 'x' } },
      { text: '' },
      5,
      ...Array(20).fill('more'),
    ],
    actions: [
      { label: 'Go', send: 'Go on' },
      { label: '' },
      'x',
      ...Array(4).fill({ label: 'B', send: 'b' }),
    ],
    bars: [{ label: 'Mon', value: '3' }, { label: 'Tue', value: 'x' }, { value: 1 }],
    unit: 'minutes long',
    table: {
      columns: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
      rows: [[1, null, 'x'], 'bad', ...Array(20).fill([])],
    },
    extra: 'gone',
  });
  assert.equal(card.title.length, 80);
  assert.equal(card.text.length, 1200);
  assert.equal(card.takeaway.length, 140);
  assert.deepEqual(card.metrics, [
    { label: 'Rent', value: '42', note: '' },
    { label: 'A', value: '1', note: long.slice(0, 40) },
  ]);
  assert.equal(card.items.length, 11);
  assert.deepEqual(card.items.slice(0, 3), [
    { text: 'plain' },
    { text: 'open', done: false, do: { label: 'Do it', send: 'Please do' } },
    { text: 'half' },
  ]);
  assert.deepEqual(
    card.actions.map(action => action.label),
    ['Go', 'B', 'B'],
  );
  assert.deepEqual(card.bars, [{ label: 'Mon', value: 3 }]);
  assert.equal(card.unit, 'minutes ');
  assert.equal(card.table.columns.length, 6);
  assert.equal(card.table.rows.length, 12);
  assert.deepEqual(card.table.rows[0], ['1', '', 'x', '', '', '']);
  assert.deepEqual(Object.keys(card), [
    'title',
    'text',
    'metrics',
    'items',
    'takeaway',
    'actions',
    'bars',
    'unit',
    'table',
  ]);
});

test('a card with nothing on it is refused', () => {
  const needs = /needs a title and at least one of/;
  for (const input of [
    null,
    'x',
    {},
    { title: 'A' },
    { text: 'a' },
    { title: 'A', items: [] },
    { title: 'A', takeaway: 'b' },
  ])
    assert.throws(() => cleanCard(input), needs);
});

test('Brok shows a card, knows what is ticked on it and changes it', async () => {
  const items = ['Bread', { text: 'Milk', done: false }, { text: 'Eggs', done: true }];
  assert.match(await run('show_card', { title: 'Shopping', items }), /^The card is in the notch/);
  const { id } = shown.at(-1);
  assert.match(id, /^card_/);
  assert.equal(cardState({ id, done: [true, true, 'no'] }), true);
  assert.equal(
    cardNote(),
    "(Context: a card is up in the user's notch, titled “Shopping”. Its rows:\n1. Bread\n2. [ticked] Milk\n3. [ticked] Eggs\nIf they ask to add to it, remove, tick or change it, use edit_card on it instead of making a new card.)\n\n",
  );
  const change = {
    untick: 3,
    tick: ['1', 99, 'x'],
    remove: [2],
    add: ['Jam', { text: 'Tea', done: false }],
    title: 'Food',
  };
  assert.equal(
    await run('edit_card', change),
    'The card now reads:\nFood\n1. [ticked] Bread\n2. [not ticked] Eggs\n3. Jam\n4. [not ticked] Tea',
  );
  assert.equal(shown.at(-1).id, id);
});

test('a card the user closed is gone', async () => {
  await putCard(cleanCard({ title: 'Note', text: 'Hello' }));
  assert.match(cardNote(), /titled “Note”\. If they ask/);
  assert.equal(await run('edit_card', { text: 'Bye' }), 'The card now reads:\nNote\nBye');
  assert.equal(cardState({ id: shown.at(-1).id, gone: true }), true);
  assert.equal(cardNote(), '');
});

test('only Brok has cards, and a refusal of the notch is passed on', async () => {
  assert.equal(
    await run('show_card', { title: 'A', text: 'b' }, 'nova'),
    'Only Brok can show cards on the screen.',
  );
  assert.equal(await run('edit_card', {}, 'nova'), 'Only Brok can change cards.');
  await assert.rejects(run('show_card', { title: 'Broken', text: 'b' }), /No room/);
});
