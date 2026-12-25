import test from 'node:test';
import assert from 'node:assert/strict';
import { TEAM } from '../helpers/brok.mjs';
import { lostBetween } from '../../tools/botsafe/check.mjs';

const full = () => ({
  ...structuredClone(TEAM),
  memories: [{ id: 'm1', text: 'Likes tea' }],
  routines: { r1: { id: 'r1' } },
});

test('growth is fine', () => {
  const after = full();
  after.transcripts.nova.push({ id: 'new' });
  after.memories.push({ id: 'm2' });
  assert.deepEqual(lostBetween(full(), after), []);
});

test('everything that goes missing is named', () => {
  const after = full();
  delete after.agents.brok;
  after.agents.nova.purpose = '';
  after.memories = [];
  after.routines = {};
  assert.deepEqual(lostBetween(full(), after), [
    'Brok: the whole Bot',
    'Nova: purpose',
    '1 memories',
    'routines: r1',
  ]);
});
