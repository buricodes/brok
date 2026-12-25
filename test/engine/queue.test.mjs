import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chatRow } from '../helpers/sandbox.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { setEngineStage } from './stage.mjs';

const WEEK_AGO = Date.now() - 8 * 24 * 3600_000;
const stage = await setEngineStage({
  config: { maxParallel: 1 },
  bots: {
    lost: { name: 'Lost', sessionId: 'lost-1', wantsFresh: true, lastReflectAt: WEEK_AGO },
    swap: { name: 'Swap', sessionId: 'swap-1' },
    pool: { name: 'Pool', sessionId: 'pool-1', brain: { via: 'server', model: 'small' } },
  },
  transcripts: { swap: [chatRow('r1', { kind: 'message', role: 'user', content: 'Hi Swap' })] },
});
const { db, Engine, heard, shownIn, quiet, until } = stage;
const record = useRecording(path.join(import.meta.dirname, 'queue-recorded.json'), stage.steady);
const { Control } = await import('../../backend/src/modules/bots/index.ts');
const Transcript = await import('../../backend/src/lib/transcript.ts');
const { Tricks } = await import('../../backend/src/modules/approvals/index.ts');

const told = [];
const tell = name => (worked, said) => told.push([name, worked, said]);
const forget = () => told.splice(0);
let from = 0;
const newlyHeard = () => {
  const all = heard();
  const fresh = all.slice(from);
  from = all.length;
  return fresh;
};
const oneAtATime = names => names.map(([name]) => name);

test('with one place, Bots wait their turn and messages for a waiting Bot join up', async () => {
  Engine.sendUserMessage('nova', 'scene:slow', tell('first'));
  Engine.sendUserMessage('kim', 'scene:hello one', tell('second'));
  Engine.sendUserMessage('kim', 'two scene:hello', tell('third'));
  Engine.runFresh('kim', 'scene:hello routine', tell('fresh'), 'side');
  Engine.sendUserMessage('swap', 'scene:hello', tell('swap'));
  record('running', Engine.runningIds());
  await quiet();
  await until(() => told.length === 5, 'everyone was told');
  record('told in turn', forget());
  record('heard in turn', newlyHeard());
  record('rows: kim', shownIn('kim'));
  record('rows: side', shownIn('side'));
});

test('a message sent before the job has started is part of it', async () => {
  const row = Transcript.append('nova', { kind: 'message', role: 'user', content: 'later' });
  Engine.sendUserMessage('nova', 'scene:hello early', tell('early'));
  Engine.sendUserMessage('nova', 'scene:hello later', tell('later'), { rowId: row.entryId });
  record('waiting mark', db.transcripts.nova.at(-1).body.waiting);
  await quiet();
  record('told: early', forget());
  record('heard: early', newlyHeard());
  record('waiting mark: after', db.transcripts.nova.find(one => one.entryId === row.entryId).body.waiting);
});

test('a message during a routine waits for the end of it', async () => {
  Engine.runFresh('nova', 'scene:slow', tell('routine'));
  await until(() => heard().length > from, 'the routine started');
  Engine.sendUserMessage('nova', 'scene:hello after', tell('chat'));
  await until(() => told.length === 2, 'both are over');
  await quiet();
  record('told: routine', forget());
  record('heard: routine', newlyHeard());
});

test('a Bot that is gone, paused or over its limit does not start', async () => {
  Engine.sendUserMessage('ghost', 'Hello', tell('ghost'));
  Control.pause('nova');
  Engine.sendUserMessage('nova', 'Hello', () => {
    throw new Error('a broken listener');
  });
  Engine.runFresh('nova', 'Hello', tell('paused'), 'side2');
  record('refused', [forget(), shownIn('nova').at(-1), shownIn('side2'), Engine.startHandover('nova')]);
  Control.resume('nova');
  assert.deepEqual(newlyHeard(), []);
});

test('pausing ends the job and drops what waits', async () => {
  Engine.sendUserMessage('nova', 'scene:forever', tell('running'));
  await until(() => heard().length > from, 'the job started');
  Engine.sendUserMessage('kim', 'scene:hello', tell('waiting'));
  Control.pause('kim');
  record('dropped', forget());
  Control.pause('nova');
  await quiet();
  record('ended', forget());
  Control.resume();
  newlyHeard();
});

test('a running step can be stopped, and only that', async () => {
  record('stop: idle', await Engine.stopStep('nova'));
  record('stop: ghost', await Engine.stopStep('ghost'));
  record('reading: idle', await Engine.liveReading('nova'));
  Engine.sendUserMessage('nova', 'scene:forever');
  await until(() => heard().length > from, 'the job started');
  record('stop: no command', await Engine.stopStep('nova'));
  const reading = await Engine.liveReading('nova');
  record('reading: running', [Object.keys(reading), reading.running]);
  Engine.tellQuietly('nova', 'A quiet word');
  Engine.interrupt('nova');
  await quiet();
  newlyHeard();
  Engine.sendUserMessage('nova', 'scene:hello');
  await quiet();
  record('quiet word', newlyHeard());
});

test('a finding is told to the job while it runs', async () => {
  assert.equal(typeof Tricks.wire, 'function');
  Engine.sendUserMessage('nova', 'scene:forever');
  await until(() => heard().length > from, 'the job started');
  Engine.sendUserMessage('nova', 'Stop that', tell('steered'), { fromUser: true });
  await until(() => heard().length > from + 1, 'the message was heard');
  record('steered', newlyHeard());
  Engine.interrupt('nova');
  await quiet();
  record('told: steered', oneAtATime(forget()));
});

test('a handover needs a session, a plan and a free place', async () => {
  record(
    'can hand over',
    ['nova', 'kim', 'swap', 'lost', 'pool', 'ghost'].map(id => Engine.canHandOver(id)),
  );
  assert.equal(Engine.startHandover('swap'), true);
  record('hidden while it runs', Engine.runningIds());
  record('second handover', Engine.startHandover('swap'));
  await quiet();
  const { handover, pastSessions, sessionId } = db.agents.swap;
  record('handed over', [handover.text.length, handover.recent.length, pastSessions.length, sessionId]);
  record('rows: swap', shownIn('swap'));
  assert.ok(!('handover:swap' in db.transcripts));
});

test('a handover that fails keeps the notes for later', async () => {
  assert.equal(Engine.startHandover('lost'), true);
  await quiet();
  record('rows: lost', shownIn('lost'));
  record('lost Bot', [
    db.agents.lost.handover,
    db.agents.lost.wantsFresh,
    'handoverTriedAt' in db.agents.lost,
  ]);
});

test('a session that grew too long is handed over by itself, before the next Bot', async () => {
  newlyHeard();
  db.agents.swap.wantsFresh = true;
  delete db.agents.swap.handoverTriedAt;
  Engine.sendUserMessage('swap', 'scene:hello', tell('swap'));
  Engine.sendUserMessage('kim', 'scene:hello kim', tell('kim'));
  await until(() => told.length === 2, 'both are over');
  await quiet();
  record(
    'order',
    newlyHeard().map(text => text.slice(0, 40)),
  );
  record('told: swap', forget());
});

test('a new Bot says hello', async () => {
  Engine.kickstart('kim');
  await quiet();
  record('kickstart', newlyHeard());
});
