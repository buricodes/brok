import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { chatRow, useSandbox } from '../helpers/sandbox.mjs';
import { until } from '../helpers/talk.mjs';
import { TEAM } from '../helpers/brok.mjs';

const sandbox = useSandbox({ BROK_LATER_GRACE: '1', BROK_LATER_TICK: '40' });
sandbox.writeDatabase(TEAM);
const { Later } = await import('../../backend/src/modules/models/index.ts');
const Config = await import('../../backend/src/config/config.ts');
const { db } = await import('../../backend/src/lib/store.ts');

let sent = [];
let running = [];
Later.use({ sendUserMessage: (id, text) => sent.push([id, text]), runningIds: () => running });
const choose = (how, rowId = 'row3') => Later.OPS['limit-send']({ agentId: 'nova', rowId, how });
const limit = () => db.transcripts.nova.at(-1).body.limit;
const inAnHour = () => Date.now() + 3600_000;

beforeEach(() => {
  sent = [];
  running = [];
  db.later = {};
  Config.set({ apiKey: '', apiProvider: '', apiModel: '' });
  db.transcripts.nova = [
    chatRow('row1', { kind: 'message', role: 'user', content: 'Find news' }),
    chatRow('row2', { kind: 'message', role: 'user', content: 'About tea' }),
    chatRow('row3', { kind: 'notice', text: 'Out of usage', limit: { resetAt: inAnHour(), key: false } }),
  ];
});

test('everything the user asked since the last answer is sent again', () => {
  assert.equal(Later.unanswered('nova'), 'Find news\n\nAbout tea');
  db.transcripts.nova.splice(1, 0, chatRow('row4', { kind: 'message', role: 'assistant', content: 'Hi' }));
  assert.equal(Later.unanswered('nova'), 'About tea');
  assert.equal(Later.unanswered('room'), '');
  assert.deepEqual(Later.resend('room', 'Why.'), { error: 'There is nothing to try again' });
  assert.deepEqual(Later.resend('nova', 'It broke.'), { ok: true });
  assert.match(sent[0][1], /^\[Brok system\] It broke\. Carry on with what they asked.*\n\nAbout tea$/s);
});

test('files the user attached go along', () => {
  db.transcripts.nova.splice(2, 0, chatRow('row4', { kind: 'user-attachment', file_path: '/made/up.txt' }));
  assert.equal(Later.unanswered('nova'), 'Find news\n\nAbout tea\n\nAttached files: /made/up.txt');
});

test('a limit says when it ends, but not for routines or without a time', () => {
  const { limit: said } = Later.about('nova', 'You hit your limit. Resets 11:59pm');
  assert.deepEqual([said.key, said.later], [false, false]);
  assert.equal(new Date(said.resetAt).getHours(), 23);
  assert.deepEqual(Later.about('nova', 'You hit your limit. Resets 11:59pm', true), {});
  assert.deepEqual(Later.about('nova', 'You hit your limit.'), {});
});

test('sending later is remembered, shown and can be taken back', () => {
  assert.deepEqual(choose('later'), { ok: true });
  assert.deepEqual(db.later, { nova: { at: limit().resetAt, row: 'row3' } });
  assert.equal(limit().later, true);
  assert.deepEqual(choose('cancel'), { ok: true });
  assert.deepEqual([db.later, limit().later], [{}, false]);
});

test('when the time has come it is sent once', async () => {
  db.transcripts.nova.at(-1).body.limit.resetAt = Date.now() - 1000;
  running = ['nova'];
  db.later.nova = { at: Date.now() - 1000, row: 'row3' };
  await new Promise(resolve => setTimeout(resolve, 120));
  assert.equal(sent.length, 0);
  running = [];
  await until(() => sent.length, 'the message was sent');
  assert.match(sent[0][1], /the user asked for their message to be sent again/);
  assert.deepEqual(db.later, {});
  assert.equal(limit().later, false);
  assert.ok(limit().sentAt);
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(sent.length, 1);
});

test('an answer in the meantime makes it unnecessary', async () => {
  db.later.nova = { at: inAnHour(), row: 'row3' };
  const answer = chatRow('row9', { kind: 'message', role: 'assistant', content: 'Here' });
  db.transcripts.nova.push(answer);
  await until(() => !db.later.nova, 'the wish was dropped');
  assert.equal(sent.length, 0);
  assert.throws(() => choose('later'), { message: 'That message has been answered already' });
});

test('a new limit message takes over the wish', () => {
  db.later.nova = { at: 5, row: 'old' };
  Later.noted('nova', db.transcripts.nova[2]);
  assert.deepEqual(db.later.nova, { at: limit().resetAt, row: 'row3' });
});

test('wrong choices are refused', () => {
  assert.throws(() => choose('later', 'row1'), { message: 'That message is no longer waiting' });
  assert.throws(() => choose('maybe'), { message: 'Unknown choice' });
  assert.throws(() => choose('key'), { message: /Add an Anthropic key first/ });
  running = ['nova'];
  assert.throws(() => choose('later'), { message: 'It is already working' });
});

test('the own key can be used at once', () => {
  Config.set({ apiKey: 'sk-ant-made-up', apiProvider: 'anthropic', apiModel: 'claude-haiku-5-5' });
  assert.deepEqual(choose('key'), { ok: true });
  assert.match(sent[0][1], /The user chose to go on with their own key/);
  assert.deepEqual([limit().later, limit().byKey], [false, true]);
});
