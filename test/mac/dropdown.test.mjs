import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { act, finish, useFakeClaudeApi } from '../helpers/fake-claude-api.mjs';
import { fakeHands } from '../helpers/fake-hands.mjs';
import { startFakeNotch } from '../helpers/fake-notch.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const NOTCH_PORT = 9583;
const SIZES = ['Small', 'Medium', 'Large', 'Extra large'];
const sandbox = useSandbox({ BROK_NOTCH_URL: `http://127.0.0.1:${NOTCH_PORT}` });
sandbox.writeConfig({ boxes: false, apiProvider: 'anthropic', apiModel: 'claude-haiku-5-5' });
fs.writeFileSync(process.env.BROK_KEYS_FILE, JSON.stringify({ 'Brok Settings/apiKey': 'made-up-key' }));
sandbox.writeDatabase({
  agents: { brok: { id: 'brok', name: 'Brok', kind: 1, access: 'ask' } },
  settings: { mainAgentId: 'brok' },
  transcripts: { brok: [] },
});
const api = useFakeClaudeApi();
const Mac = await import('../../backend/src/modules/mac/index.ts');
const useMac = () => Mac.TOOLS.find(tool => tool.name === 'use_mac').run('brok', { goal: 'Pick a size' });

const at = (n, role, label, more = {}) => ({ n, role, label, x: 100, y: 40 * n, w: 80, h: 20, ...more });
let notch;
let hands;
let size;
const did = () =>
  hands.asked
    .filter(([op]) => op === 'act')
    .map(([, { kind, n, text, keys }]) =>
      [kind, n, kind === 'focus' ? undefined : (text ?? keys)].filter(part => part !== undefined),
    );
const told = () => JSON.stringify(api.asked.at(-1).messages.at(-1));
const run = async (...steps) => {
  api.script.push(act('Choosing', ...steps), finish('Chosen.'));
  await useMac();
};

before(async () => {
  notch = await startFakeNotch(NOTCH_PORT, sandbox.folder);
  notch.answers['/hands'] = given => hands.answer(given);
});
beforeEach(() => {
  hands = fakeHands();
  hands.focused = { role: 'PopUpButton', label: 'Pot size' };
  size = 'Small';
  api.reset();
  hands.instead.act = ({ kind, text }) => {
    const option = SIZES.find(each => each.startsWith(text));
    if (kind === 'type' && option) size = option;
    return { ok: true };
  };
  hands.instead.see = () => {
    hands.screen.items = [
      at(1, 'PopUpButton', 'Pot size', { value: size }),
      at(2, 'MenuItem', '', { value: size }),
      at(3, 'PopUpButton', 'More actions'),
      at(4, 'Button', 'Large'),
    ];
    return null;
  };
});
after(() => notch.stop());

const CHOSEN = [
  ['focus', 1],
  ['type', 1, 'Large'],
];

test('pressing a dropdown and then an option chooses it without opening the menu', async () => {
  await run({ kind: 'press', n: 1 }, { kind: 'press', name: 'Large' });
  assert.deepEqual(did(), CHOSEN);
  assert.equal(size, 'Large');
  assert.match(told(), /chose “Large” in “Pot size”/);
});

test('a dropdown can be part of a form, by number or by name', async () => {
  await run({ kind: 'fill', fields: [{ n: 1, text: 'Large' }] });
  assert.deepEqual(did(), CHOSEN);
  size = 'Small';
  await run({ kind: 'fill', fields: [{ name: 'Pot size', text: 'Medium' }] });
  assert.equal(size, 'Medium');
});

test('return after typing an option is left out, since it could send the form', async () => {
  await run({ kind: 'press', n: 1 }, { kind: 'type', text: 'Large' }, { kind: 'key', keys: 'return' });
  assert.deepEqual(did(), CHOSEN);
});

test('an option that is not there changes nothing, and the second press opens the menu', async () => {
  await run({ kind: 'press', n: 1 }, { kind: 'press', name: 'Huge' });
  assert.equal(size, 'Small');
  assert.match(told(), /has no option that starts with “Huge”. It still says “Small”/);
  api.script.push(act('Choosing', { kind: 'press', n: 1 }, { kind: 'press', name: 'Huge' }));
  api.script.push(act('Looking', { kind: 'press', n: 1 }), finish('Open.'));
  hands.asked = [];
  await useMac();
  assert.deepEqual(did().at(-1), ['press', 1]);
});

test('a menu button that only looks like a dropdown is pressed as before', async () => {
  await run({ kind: 'press', n: 3 });
  assert.deepEqual(did(), [['press', 3]]);
});

test('equal buttons in a list are told apart by the words before them', async () => {
  const list = plants => [
    at(1, 'Button', 'Close the note'),
    ...plants.flatMap((plant, index) => [
      { role: 'StaticText', label: plant, x: 20, y: 90 + 40 * index, w: 60, h: 20 },
      at(10 + index, 'Button', 'Add', { x: 300, y: 90 + 40 * index }),
    ]),
  ];
  let isClosed = false;
  hands.instead.act = () => {
    isClosed = true;
    return { ok: true };
  };
  hands.instead.see = () => {
    hands.screen.items = list(isClosed ? ['Mint', 'Sage', 'Rosemary'] : ['Sage', 'Rosemary', 'Thyme']);
    return null;
  };
  await run({ kind: 'press', n: 1 }, { kind: 'press', n: 11 });
  assert.deepEqual(did(), [
    ['press', 1],
    ['press', 12],
  ]);
});
