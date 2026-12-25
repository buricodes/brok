import test from 'node:test';
import assert from 'node:assert/strict';
import { chatRow, useSandbox } from '../helpers/sandbox.mjs';

const HOUR = 3_600_000;
const sandbox = useSandbox({ BROK_X_TICK: '100' });
const item = (id, status, more) => ({
  id,
  status,
  to: null,
  posts: [{ id: `post-${id}`, text: `words ${id}`, clip: '' }],
  clips: [],
  ...more,
});
const items = [
  item('waiting', 'wait', { at: Date.now() }),
  item('writing', 'posting'),
  item('sending', 'posting', { sending: true }),
  item('missed', 'later', { at: Date.now() - 3 * HOUR }),
  item('soon', 'later', { at: Date.now() + HOUR }),
];
sandbox.writeDatabase({
  agents: { bot: { id: 'bot', name: 'Scone', kind: 1, xPosting: true } },
  settings: { mainAgentId: 'bot' },
  transcripts: {
    bot: [chatRow('card1', { kind: 'send-message', message: { type: 'x-card', x: { id: 'card1', items } } })],
  },
});
const { OPS } = await import('../../backend/src/modules/x/index.ts');
const { findCard } = await import('../../backend/src/modules/x/cards.ts');
const statuses = () =>
  Object.fromEntries(findCard('bot', 'card1').card.items.map(each => [each.id, each.status]));

test('after a restart nothing is posted by surprise', async () => {
  await new Promise(resolve => setTimeout(resolve, 400));
  assert.deepEqual(statuses(), {
    waiting: 'edit',
    writing: 'edit',
    sending: 'unsure',
    missed: 'edit',
    soon: 'later',
  });
});

test('turning posting off takes back everything planned', () => {
  OPS['x-on']({ agentId: 'bot', on: false });
  assert.equal(statuses().soon, 'edit');
});

test('nothing can be posted while posting is off', async () => {
  await assert.rejects(OPS['x-send']({ agentId: 'bot', id: 'card1', item: 'soon' }), /Posting is off/);
});
