import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { useSandbox } from '../helpers/sandbox.mjs';

const BOTS = ['brok', 'nova', 'sage', 'dash', 'atlas', 'crumb', 'ledger', 'patch'];
useSandbox().writeDatabase({
  agents: Object.fromEntries(BOTS.map(id => [id, { id, name: id, kind: 1 }])),
  settings: { mainAgentId: 'brok' },
});
const { db } = await import('../../backend/src/lib/store.ts');
const { Arrangement } = await import('../../backend/src/modules/bots/index.ts');
const { ARRANGEMENT } = await import('../../backend/src/app/window/actions/arrangement.ts');

const top = { kind: 'top' };
const startGroup = (botId, name) => Arrangement.put(botId, { kind: 'new-group', name }).groups.at(-1).id;
const groups = () => Arrangement.current().groups.map(({ name, botIds }) => [name, ...botIds]);

beforeEach(() => {
  delete db.settings.arrangement;
});

test('six Bots fit at the top, in the order they are put there', () => {
  for (const id of BOTS.slice(0, 6)) Arrangement.put(id, top);
  assert.deepEqual(Arrangement.current().pins, BOTS.slice(0, 6));
  assert.throws(() => Arrangement.put('ledger', top), /6 Bots fit at the top/);
  Arrangement.put('crumb', { kind: 'top', before: 'nova' });
  assert.deepEqual(Arrangement.current().pins.slice(0, 3), ['brok', 'crumb', 'nova']);
});

test('a hidden Bot does not take one of the six places', () => {
  for (const id of BOTS.slice(0, 6)) Arrangement.put(id, top);
  db.agents.dash.hidden = true;
  Arrangement.put('ledger', top);
  delete db.agents.dash.hidden;
  assert.equal(Arrangement.current().pins.length, 7);
});

test('a Bot is in one place at a time and an empty group goes away', () => {
  const work = startGroup('nova', 'Work');
  Arrangement.put('sage', { kind: 'group', groupId: work });
  assert.deepEqual(groups(), [['Work', 'nova', 'sage']]);
  Arrangement.put('nova', top);
  assert.deepEqual(groups(), [['Work', 'sage']]);
  Arrangement.put('sage', { kind: 'list' });
  assert.deepEqual(groups(), []);
  assert.throws(() => Arrangement.put('nova', { kind: 'group', groupId: work }), /That group is gone/);
  assert.deepEqual(Arrangement.current().pins, ['nova']);
});

test('the same name means the same group, and joining opens it', () => {
  Arrangement.fold(startGroup('nova', 'Work'), true);
  startGroup('sage', 'work');
  assert.deepEqual(groups(), [['Work', 'nova', 'sage']]);
  assert.equal(Arrangement.current().groups[0].isClosed, false);
});

test('a group is renamed and taken apart without touching its Bots', () => {
  const work = startGroup('nova', 'Work');
  Arrangement.rename(work, 'Office');
  assert.deepEqual(groups(), [['Office', 'nova']]);
  startGroup('sage', 'Home');
  assert.throws(() => Arrangement.rename(work, 'home'), /already have a group called home/);
  Arrangement.put('sage', { kind: 'list' });
  assert.deepEqual(Arrangement.takeApart(work), { pins: [], groups: [] });
  assert.equal(db.agents.nova.name, 'nova');
});

test('a deleted Bot leaves no gap', () => {
  Arrangement.put('patch', top);
  const { patch } = db.agents;
  delete db.agents.patch;
  assert.deepEqual(Arrangement.current().pins, []);
  assert.throws(() => Arrangement.put('patch', top), /No such Bot/);
  db.agents.patch = patch;
});

test('requests in another form are refused', () => {
  const place = ARRANGEMENT['bot-place'];
  assert.throws(() => place({ botId: 'nova', place: { kind: 'moon' } }));
  assert.throws(() => place({ botId: 'nova', place: { kind: 'new-group', name: '   ' } }));
  assert.throws(() => place({ botId: 'nova', place: { kind: 'new-group', name: 'x'.repeat(25) } }));
  assert.deepEqual(
    place({ botId: 'nova', place: { kind: 'new-group', name: ' Work ' } }).groups[0].name,
    'Work',
  );
});
