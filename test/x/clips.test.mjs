import test from 'node:test';
import assert from 'node:assert/strict';
import { chatRow, useSandbox } from '../helpers/sandbox.mjs';

const sandbox = useSandbox();
const clip = name => ({ path: `/${name}.mp4`, name, size: 1, at: 1 });
const item = {
  id: 'one',
  status: 'edit',
  to: null,
  posts: [
    { id: 'first', text: 'hello', clip: '/a.mp4' },
    { id: 'second', text: 'again', clip: '/b.mp4' },
  ],
  clips: [clip('a'), clip('b')],
};
const x = { id: 'card1', items: [item, { ...item, id: 'gone', status: 'posted' }] };
sandbox.writeDatabase({
  agents: { bot: { id: 'bot', name: 'Scone', kind: 1 } },
  settings: { mainAgentId: 'bot' },
  transcripts: { bot: [chatRow('card1', { kind: 'send-message', message: { type: 'x-card', x } })] },
});
const { OPS } = await import('../../backend/src/modules/x/index.ts');
const { findItem } = await import('../../backend/src/modules/x/cards.ts');
const drop = (id, path) =>
  OPS['x-drop-clip']({
    agentId: 'bot',
    id: 'card1',
    item: id,
    path,
    posts: [{ id: 'first', text: 'typed just now' }],
  });

test('a removed clip leaves the list and the post that used it, and typed words stay', async () => {
  await drop('one', '/a.mp4');
  const { clips, posts } = findItem('bot', 'card1', 'one').item;
  assert.deepEqual(
    clips.map(({ path }) => path),
    ['/b.mp4'],
  );
  assert.deepEqual(
    posts.map(post => post.clip),
    ['', '/b.mp4'],
  );
  assert.equal(posts[0].text, 'typed just now');
});

test('a post that is already out keeps its clips', async () => {
  await assert.rejects(drop('gone', '/a.mp4'), /no longer be changed/);
  assert.equal(findItem('bot', 'card1', 'gone').item.clips.length, 2);
});
