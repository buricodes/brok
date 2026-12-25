import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrok, TEAM } from '../helpers/brok.mjs';

let brok;
before(async () => {
  brok = await startBrok(9638, {
    ...structuredClone(TEAM),
    memories: [
      { id: 'm1', text: 'Likes tea', agentId: 'nova', createdAt: 1, status: 'proposed' },
      { id: 'm2', text: 'Has a cat', agentId: 'nova', createdAt: 2 },
    ],
  });
});
after(() => brok?.stop());

const map = async () => (await brok.get('/brok/brain')).json();
const choose = async input => (await brok.post('/brok/memory', input)).json();

test('the map and what happens now', async () => {
  const { main, nodes } = await map();
  assert.equal(main, 'brok');
  assert.deepEqual(
    nodes.filter(({ type }) => type === 'memory').map(({ detail }) => detail),
    ['Has a cat'],
  );
  const live = await (await brok.get('/brok/brain/live?since=5')).json();
  assert.deepEqual([live.running, live.events, live.steps], [[], [], []]);
  assert.match(JSON.stringify(await (await brok.post('/brok/brain/ask', {})).json()), /Ask something first/);
});

test('keeping and forgetting', async () => {
  assert.deepEqual(await choose({ id: 'm1', keep: true }), { ok: true });
  assert.deepEqual(await choose({ id: 'm1', keep: true }), { ok: false });
  assert.deepEqual(await choose({ id: 'm2', forget: true }), { ok: true });
  assert.deepEqual(await choose({ id: 'm2', forget: true }), { ok: false });
  const { nodes } = await map();
  assert.deepEqual(
    nodes.filter(({ type }) => type === 'memory').map(({ id }) => id),
    ['m1'],
  );
});
