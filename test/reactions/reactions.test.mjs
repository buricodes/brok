import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { useSandbox } from '../helpers/sandbox.mjs';

useSandbox().writeDatabase({
  agents: {
    nova: { id: 'nova', name: 'Nova', kind: 1 },
    room: { id: 'room', name: 'Room', kind: 2 },
  },
  transcripts: { nova: [], room: [] },
});
const { db } = await import('../../backend/src/lib/store.ts');
const Transcript = await import('../../backend/src/lib/transcript.ts');
const Reactions = await import('../../backend/src/modules/reactions/index.ts');
const { CHAT } = await import('../../backend/src/app/window/actions/chat.ts');
const { reactToMessage } = await import('../../backend/src/modules/tools/botTools/reactions.ts');
const { routineRuns } = await import('../../backend/src/modules/tools/index.ts');

const { nova } = db.agents;
const say = (id, content, more = {}) =>
  Transcript.append('nova', { id, kind: 'message', role: 'assistant', content, ...more });
const ask = (id, content, more = {}) => say(id, content, { role: 'user', ...more });
const reactionOn = (id, chat = 'nova') => Transcript.find(chat, id).body.reaction;
const react = (rowId, emoji, more = {}) => CHAT.react({ agentId: 'nova', rowId, emoji, ...more });

beforeEach(() => {
  db.transcripts.nova.length = 0;
  delete nova.reactions;
  routineRuns.clear();
});

test('a reaction sits on the message and the Bot reads it from then on', () => {
  say('a', 'Three  quiet\ncafés');
  say('b', 'x'.repeat(400));
  react('a', '❤️');
  react('b', '👎', { reason: 'Too long' });
  assert.deepEqual(reactionOn('a'), { emoji: '❤️', reason: undefined });
  const news = Reactions.takeNews(nova);
  assert.match(news, /👎 \(too long\) "x{160}"\n- ❤️ "Three quiet cafés"/);
  assert.equal(Reactions.takeNews(nova), '');
  assert.equal(Reactions.promptNote(nova), '', 'the instructions stay the same during the day');
  for (const kept of nova.reactions) kept.day = 'yesterday';
  const note = Reactions.promptNote(nova);
  assert.match(note, /Liked:\n- ❤️ "Three quiet cafés"/);
  assert.match(note, /Not good:\n- 👎 \(too long\) "x{160}"/);
  assert.equal(Reactions.promptNote({ id: 'new' }), '');
});

test('changing a reaction replaces it and taking it away leaves nothing', () => {
  say('a', 'Hello');
  react('a', '👍');
  react('a', '😂');
  assert.deepEqual(
    nova.reactions.map(({ emoji }) => emoji),
    ['😂'],
  );
  react('a', null);
  assert.equal(reactionOn('a'), undefined);
  assert.equal(Reactions.promptNote(nova), '');
});

test('only the latest twenty are kept', () => {
  for (let count = 0; count < 25; count++) {
    say(`m${count}`, `Message ${count}`);
    react(`m${count}`, '👍');
  }
  assert.equal(nova.reactions.length, 20);
  assert.equal(nova.reactions[0].words, 'Message 24');
});

test('in a room it counts for the Bot that wrote the message', () => {
  Transcript.append('room', {
    ...{ id: 'r', kind: 'message', role: 'assistant', content: 'From Nova' },
    author: { id: 'nova', name: 'Nova' },
  });
  react('r', '🎉', { agentId: 'room' });
  assert.equal(nova.reactions[0].words, 'From Nova');
  assert.equal(db.agents.room.reactions, undefined);
});

test('unknown messages, own messages and unknown emoji are refused', () => {
  ask('mine', 'Hi');
  assert.throws(() => react('gone', '👍'), /That message is gone/);
  assert.throws(() => react('mine', '👍'), /That message is gone/);
  assert.throws(() => react('mine', '💣'), /did not understand/);
  assert.throws(() => react('mine', '👎', { reason: 'Because' }), /did not understand/);
});

test('a Bot reacts to the latest message the user wrote and it has read', () => {
  ask('one', 'Thanks');
  ask('three', 'Not read yet', { waiting: true });
  assert.match(reactToMessage.run('nova', { emoji: '❤️' }), /Done/);
  assert.deepEqual(reactionOn('one'), { emoji: '❤️' });
  assert.equal(reactionOn('three'), undefined);
  ask('two', 'From a teammate', { fromAgent: { id: 'kim', name: 'Kim' } });
  assert.throws(() => reactToMessage.run('nova', { emoji: '👍' }), /not from the user/);
});

test('a Bot cannot react with a thumbs down, from a routine, or to nothing', () => {
  assert.throws(() => reactToMessage.run('nova', { emoji: '❤️' }), /not from the user/);
  ask('one', 'Thanks');
  assert.throws(() => reactToMessage.run('nova', { emoji: '👎' }), /Pick one of/);
  routineRuns.add('nova');
  assert.throws(() => reactToMessage.run('nova', { emoji: '👍' }), /own chat/);
});
