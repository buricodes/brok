import test, { beforeEach } from 'node:test';
import path from 'node:path';
import { settle } from '../helpers/fake-clock.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { setBotsStage } from './stage.mjs';

const stage = await setBotsStage();
const { db, model, Config } = stage;
const steady = text => stage.steady(text).replace(/rm_[a-z0-9]{12,}/g, 'rm_id');
const record = useRecording(path.join(import.meta.dirname, 'rooms-recorded.json'), steady);
const { Rooms, Roster } = await import('../../backend/src/modules/bots/index.ts');
const Transcript = await import('../../backend/src/lib/transcript.ts');

const turns = [];
let reply = () => [true, 'Fine.'];
let thinksFor = 0;
const early = Rooms.onUserMessage('room', 'too early');
await early;
Rooms.wire((agentId, text, onDone, transcriptId) => {
  turns.push({ agentId, text, transcriptId, live: Transcript.isLive('room') });
  db.transcripts[transcriptId] = [];
  setTimeout(() => onDone(...reply(agentId)), thinksFor);
});
const said = () => db.transcripts.room.map(({ body }) => body);
async function say(text, room = 'room') {
  turns.length = 0;
  model.asked.length = 0;
  await Rooms.onUserMessage(room, text);
  return { turns: turns.map(({ agentId }) => agentId), said: said().length, live: Transcript.isLive('room') };
}

beforeEach(() => {
  db.transcripts.room = [];
  db.agents.room.memberAgentIds = ['nova', 'scone'];
  reply = () => [true, ' Fine. '];
  model.answer = () => '{"ids":["scone"]}';
});

test('who answers: named Bots, else the ones that fit, else everyone', async () => {
  record('named', await say('hey @nova, look'));
  record('named: both, in the order of the room', await say('Scone and nova!'));
  record('part of a word is no name', await say('novation'));
  record('picked by the model', await say('Write a post'));
  record('picked: question', model.asked[0]?.question);
  for (const answer of [
    '{"ids":["nova","nova","ghost"]}',
    '{"ids":[]}',
    '{"ids":["ghost"]}',
    'nonsense',
    null,
  ]) {
    model.answer = () => answer;
    record(`picked: ${answer}`, (await say('Write a post')).turns);
  }
  Config.set({ apiModel: '' });
  record('no model to ask', [(await say('Write a post')).turns, model.asked.length]);
  Config.set({ apiModel: 'small-writer' });
  db.agents.room.memberAgentIds = ['nova', 'ghost', 'room'];
  record('only one member', [(await say('Write a post')).turns, model.asked.length]);
});

test('each Bot reads what was said before it', async () => {
  db.transcripts.room = [
    chatRow('m_1', { kind: 'message', role: 'user', content: 'Hello' }),
    chatRow('m_2', { kind: 'notice', text: 'not shown' }),
    chatRow('m_3', {
      kind: 'send-message',
      author: { id: 'nova', name: 'Nova' },
      message: { type: 'text', content: 'Hi' },
    }),
    chatRow('m_4', {
      kind: 'send-message',
      author: { id: 'nova', name: 'Nova' },
      message: { type: 'widget' },
    }),
    chatRow('m_5', { kind: 'send-message', message: { type: 'text', content: 'nobody said this' } }),
    chatRow('m_6', { kind: 'message', role: 'user', content: 'nova and scone, go' }),
  ];
  reply = id => (id === 'nova' ? [true, 'I looked.'] : [true, ' pass. ']);
  await Rooms.onUserMessage('room', 'nova and scone, go');
  record('prompts', turns.splice(-2));
  record('rows', said().slice(6));
  record('work rows are cleared', Object.keys(db.transcripts));
  delete db.agents.room.description;
  db.agents.room.memberAgentIds = ['nova'];
  await say('x');
  record('prompt alone', turns);
});

test('silence, a pass and a failure leave no row', async () => {
  for (const answer of [
    [true, 'PASS'],
    [true, '  '],
    [true, null],
    [false, 'broken'],
    [true, 'PASS on this'],
  ]) {
    reply = () => answer;
    db.transcripts.room = [];
    record(`answer: ${answer}`, (await say('nova?')).said);
  }
});

test('a message sent meanwhile is taken afterwards, only the last one', async () => {
  thinksFor = 40;
  turns.length = 0;
  const first = Rooms.onUserMessage('room', 'nova one');
  await settle(0);
  await Rooms.onUserMessage('room', 'scone two');
  await Rooms.onUserMessage('room', 'scone three');
  await first;
  await settle(200);
  thinksFor = 0;
  record(
    'meanwhile',
    turns.map(({ agentId, live }) => [agentId, live]),
  );
  record('live afterwards', Transcript.isLive('room'));
});

test('a room without Bots, and no room', async () => {
  db.agents.room.memberAgentIds = [];
  await say('hello');
  record('empty', said());
  record('no room', await say('hello', 'ghost'));
  record('is a room', ['room', 'nova', 'ghost'].map(Rooms.isRoom));
});

test('making a room and choosing who is in it', () => {
  const room = Rooms.create(
    { memberAgentIds: ['nova', 'nova', 'ghost'], description: 'Talk' },
    Roster.createBot,
  );
  record('create', room);
  record('create: named', Rooms.create({ name: 'Shop' }, Roster.createBot));
  record('members', Rooms.setMembers(room.id, ['scone', room.id, 'ghost', 'scone'])?.memberAgentIds);
  record('members: none', Rooms.setMembers(room.id)?.memberAgentIds);
  record('members: no room', Rooms.setMembers('ghost', ['nova']));
  record(
    'described',
    JSON.parse(JSON.stringify(Roster.describe(room), (_, v) => (typeof v === 'bigint' ? 'big' : v))),
  );
});

test('there is always a main Bot', () => {
  record('main', Roster.ensureMainBot());
  delete db.settings.mainAgentId;
  const { id, isNew } = Roster.ensureMainBot();
  record('main: made', [isNew, db.agents[id], db.settings.mainAgentId === id]);
});
