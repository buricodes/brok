import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { act, finish, useFakeClaudeApi } from '../helpers/fake-claude-api.mjs';
import { fakeHands } from '../helpers/fake-hands.mjs';
import { startFakeNotch } from '../helpers/fake-notch.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const NOTCH_PORT = 9695;
const sandbox = useSandbox({ BROK_NOTCH_URL: `http://127.0.0.1:${NOTCH_PORT}` });
sandbox.writeConfig({ boxes: false, apiProvider: 'anthropic', apiModel: 'claude-haiku-5-5' });
fs.writeFileSync(process.env.BROK_KEYS_FILE, JSON.stringify({ 'Brok Settings/apiKey': 'made-up-key' }));
sandbox.writeDatabase({
  agents: { brok: { id: 'brok', name: 'Brok', kind: 1, access: 'full' } },
  settings: { mainAgentId: 'brok' },
  transcripts: { brok: [] },
});
const api = useFakeClaudeApi();
const { db } = await import('../../backend/src/lib/store.ts');
const Mac = await import('../../backend/src/modules/mac/index.ts');
const useMac = goal => Mac.TOOLS.find(({ name }) => name === 'use_mac').run('brok', { goal });

const GOAL = 'Write bread on the shopping list in Notes';
const STEPS = [
  { kind: 'open', target: 'https://example.com/list?q=secret words&page=2' },
  { kind: 'press', n: 1 },
  { kind: 'type', n: 2, text: 'my private words' },
  { kind: 'type', n: 2, text: 'bread' },
  { kind: 'key', keys: 'cmd+l' },
];
let notch;
let hands;
const opening = () => JSON.stringify(api.asked[0].messages[0]);
const work = async (goal, ...steps) => {
  api.reset();
  api.script.push(act('Working', ...steps), finish('All done.'));
  return useMac(goal);
};

before(async () => {
  notch = await startFakeNotch(NOTCH_PORT, sandbox.folder);
  notch.answers['/hands'] = given => hands.answer(given);
});
beforeEach(() => {
  hands = fakeHands();
  api.reset();
  delete db.macWays;
});
after(() => notch.stop());

test('a job that worked is a hint for the next one like it, without what was typed', async () => {
  await work(GOAL, ...STEPS);
  assert.equal(db.macWays.length, 1);
  assert.deepEqual(db.macWays[0].steps, [
    'open https://example.com/list?q=(…)&page=(…)',
    'press button “New note”',
    'type (text)',
    'type “bread”',
    'key cmd+l',
  ]);
  assert.doesNotMatch(opening(), /did a job like this before/);
  await work('Write milk on the shopping list in Notes', ...STEPS.slice(1));
  assert.match(opening(), /did a job like this before[\s\S]*Asked then: Write bread[\s\S]*New note/);
  assert.equal(db.macWays.length, 1);
  assert.equal(db.macWays[0].steps.length, 4);
});
test('something else gets no hint, and a short job is not kept', async () => {
  await work(GOAL, ...STEPS);
  await work('Play some jazz on YouTube', STEPS[1]);
  assert.doesNotMatch(opening(), /did a job like this before/);
  await work('Click around in the big picture', ...Array(4).fill({ kind: 'scroll', dy: 300 }));
  assert.equal(db.macWays.length, 1);
});
test('a way that stops working is forgotten, a job that failed is never kept', async () => {
  await work(GOAL, ...STEPS);
  api.reset();
  const givesUp = finish('The list is gone.', false);
  api.script.push(act('Working', ...STEPS), givesUp, givesUp, givesUp);
  assert.match(await useMac(GOAL), /Not finished/);
  assert.deepEqual(db.macWays, []);
});
test('old ways are left out', async () => {
  await work(GOAL, ...STEPS);
  db.macWays[0].usedAt -= 61 * 24 * 3600_000;
  await work(GOAL, ...STEPS);
  assert.doesNotMatch(opening(), /did a job like this before/);
});
