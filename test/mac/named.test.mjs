import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { act, finish, useFakeClaudeApi } from '../helpers/fake-claude-api.mjs';
import { fakeHands } from '../helpers/fake-hands.mjs';
import { startFakeNotch } from '../helpers/fake-notch.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const NOTCH_PORT = 9577;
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
const useMac = () => Mac.TOOLS.find(tool => tool.name === 'use_mac').run('brok', { goal: 'Save the note' });

const at = (n, role, label, more = {}) => ({ n, role, label, x: 100, y: 40 * n, w: 80, h: 20, ...more });
let notch;
let hands;
let first;
const did = () =>
  hands.asked
    .filter(([op]) => op === 'act')
    .map(([, { kind, n, label, text }]) => [kind, n, label, text].filter(part => part !== undefined));
const told = () => JSON.stringify(api.asked.at(-1).messages.at(-1));
const run = async (...steps) => {
  api.script.push(act('Saving', ...steps), finish('Saved.'));
  await useMac();
};
const afterPress = (items, looks = 1) => {
  let seen = 0;
  hands.instead.act = ({ kind }) => {
    if (kind === 'press' && !seen) seen = 1;
    return { ok: true };
  };
  hands.instead.see = () => {
    if (seen && seen++ >= looks) hands.screen.items = items;
    return null;
  };
};

before(async () => {
  notch = await startFakeNotch(NOTCH_PORT, sandbox.folder);
  notch.answers['/hands'] = given => hands.answer(given);
});
beforeEach(() => {
  hands = fakeHands();
  first = hands.screen.items;
  api.reset();
});
after(() => notch.stop());

test('one act goes on into a dialog that was not there yet', async () => {
  hands.focused = { role: 'TextField', label: 'File name' };
  afterPress([at(1, 'TextField', 'File name:'), at(2, 'Button', 'Close'), at(3, 'Button', 'New note')], 3);
  await run(
    { kind: 'press', n: 1 },
    { kind: 'type', name: 'File name', text: 'Shopping' },
    { kind: 'press', name: 'close' },
  );
  assert.deepEqual(did(), [
    ['press', 1, 'New note'],
    ['focus', 1, 'File name:', 'Shopping'],
    ['type', 1, 'File name:', 'Shopping'],
    ['press', 2, 'Close'],
  ]);
  assert.equal(api.asked.length, 2);
});

test('a line of text without a name is found by its own words', async () => {
  afterPress([
    at(1, 'TextArea', '', { value: 'Projects' }),
    at(2, 'TextArea', '', { value: 'Plan tomorrow' }),
  ]);
  await run({ kind: 'press', n: 1 }, { kind: 'focus', name: 'Plan tomorrow' });
  assert.equal(did().at(-1)[1], 2);
});

test('a number from the old list still means the same control', async () => {
  afterPress([at(1, 'Button', 'Extra'), at(2, 'Button', 'New note'), at(3, 'TextArea', 'Body')]);
  await run({ kind: 'press', n: 1 }, { kind: 'press', name: 'Extra' }, { kind: 'press', n: 1 });
  assert.deepEqual(did().at(-1), ['press', 2, 'New note']);
});

test('a number that is gone from the new list is not guessed', async () => {
  afterPress([at(1, 'Button', 'Extra')]);
  await run({ kind: 'press', n: 1 }, { kind: 'press', name: 'Extra' }, { kind: 'focus', n: 4 });
  assert.equal(did().length, 2);
  assert.match(told(), /\[4\] is from the list before the screen changed/);
});

test('a form that comes up is filled in by its labels', async () => {
  hands.focused = { role: 'TextField', label: 'Title' };
  afterPress([at(1, 'TextField', 'Title'), at(2, 'TextField', 'Place')]);
  const fields = [
    { name: 'Title', text: 'Lunch' },
    { name: 'Place', text: 'Leeds' },
  ];
  await run({ kind: 'press', n: 1 }, { kind: 'fill', fields });
  assert.match(told(), /filled “Title”, “Place”/);
});

test('two controls with one name are not guessed, a link and its own heading count as one', async () => {
  afterPress([at(1, 'Button', 'Open'), at(2, 'Button', 'Open'), at(3, 'Button', 'Off', { off: true })]);
  await run({ kind: 'press', n: 1 }, { kind: 'press', name: 'Open' });
  assert.match(told(), /There are 2 called “Open” now/);
  hands = fakeHands();
  api.reset();
  afterPress([at(1, 'Link', 'Oat milk'), at(2, 'Heading', 'Oat milk', { y: 44 })]);
  await run({ kind: 'press', n: 1 }, { kind: 'press', name: 'Oat milk' });
  assert.deepEqual(did().at(-1), ['press', 1, 'Oat milk']);
});

test('a button that sends is never pressed unseen', async () => {
  afterPress([at(1, 'Button', 'Send now')]);
  await run({ kind: 'press', n: 1 }, { kind: 'press', name: 'Send now' });
  assert.equal(did().length, 1);
  assert.match(told(), /“Send now” is there now\. Check the new list first/);
});

test('a control that never comes ends the act, and the numbers of the next list count', async () => {
  api.script.push(
    act('Saving', { kind: 'press', n: 1 }, { kind: 'press', name: 'Nowhere' }, { kind: 'press', n: 2 }),
    act('Again', { kind: 'focus', n: 4 }),
    finish('Saved.'),
  );
  const startedAt = Date.now();
  await useMac();
  const passed = Date.now() - startedAt;
  assert.ok(passed >= 4900 && passed < 7000, `${passed}`);
  assert.deepEqual(did(), [
    ['press', 1, 'New note'],
    ['focus', 4, 'Title'],
  ]);
  assert.equal(hands.screen.items, first);
});

test('what is new on the screen is told first, and only when it is a small part', async () => {
  const added = { role: 'StaticText', label: 'Draft kept', x: 1, y: 1, w: 9, h: 9 };
  afterPress([...first, added]);
  await run({ kind: 'press', n: 1 });
  assert.match(told(), /<screen_[0-9a-f]+>\\nNew since your last list: “Draft kept”\\n\\nApp: Notes/);
  hands = fakeHands();
  api.reset();
  afterPress([at(1, 'Button', 'One'), at(2, 'Button', 'Two')]);
  await run({ kind: 'press', n: 1 });
  assert.doesNotMatch(told(), /New since/);
});

test('an app that closed by itself is told, without a picture of something else', async () => {
  hands.instead.act = () => {
    hands.instead.see = () => ({ app: '', closed: 'Notes', items: [], running: ['Brave'] });
    return { ok: true };
  };
  await run({ kind: 'press', n: 1 });
  assert.match(told(), /Notes is not running any more/);
  assert.ok(!hands.asked.some(([op]) => op === 'shot'));
});

test('the cells of a table are told row by row, and the spare ones only counted', async () => {
  const cell = (label, x, y, value) => ({ role: 'Cell', label, value, n: x + y * 10, x, y, w: 1, h: 1 });
  const many = Array.from({ length: 60 }, (_, at) => cell(`Z${at}`, at % 10, 5 + Math.floor(at / 10)));
  hands.instead.see = () => ({
    app: 'Tables',
    running: [],
    items: [cell('A1', 0, 1, 'Item'), cell('B1', 1, 1, 'Cost'), cell('A2', 0, 2), ...many],
  });
  await run({ kind: 'wait', ms: 1 });
  const list = told().replaceAll('\\"', '"').replaceAll('\\n', '\n');
  assert.match(list, /\[10\] cell "A1" = "Item"  \[11\] cell "B1" = "Cost"\n\[20\] cell "A2"/);
  assert.match(list, /21 more cells like these/);
});
