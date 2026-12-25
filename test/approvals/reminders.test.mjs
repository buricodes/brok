import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pass, settle, startFakeClock, stopFakeClock } from '../helpers/fake-clock.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { setStage } from './stage.mjs';

const HOUR = 3600_000;
const MORNING = new Date(2030, 0, 7, 9).getTime();
startFakeClock(MORNING);
const wasGoing = {
  type: 'ask-again',
  again: { status: 'going', text: 'Still?', options: [{ label: 'Yes', note: '' }], chose: 0 },
};
const { db, model, Transcript, steady } = await setStage({
  database: { transcripts: { nova: [chatRow('row1', { kind: 'send-message', message: wasGoing })] } },
});
const { Attention, Reminders } = await import('../../backend/src/modules/approvals/index.ts');
const record = useRecording(path.join(import.meta.dirname, 'reminders-recorded.json'), steady);
const { OPS } = Reminders;
const FULL = {
  worth: true,
  title: 'The order  waits',
  text: 'Shall I order the tea?',
  options: [
    { label: 'Yes', note: 'It costs 5 pounds' },
    { label: 'No' },
    null,
    { label: 'Later' },
    { label: 'x' },
  ],
  pick: 1,
  why: 'It is cheap',
  after: ['I order it', 'I leave it'],
};
const sent = [];
let running = [];
Reminders.use({
  runningIds: () => running,
  sendUserMessage: (...given) => sent.push(['send', ...given]),
  tellQuietly: (...given) => sent.push(['tell', ...given]),
});
const reminders = () => db.transcripts.nova.filter(row => row.body.message?.type === 'ask-again');
const again = () => reminders().map(row => row.body.message.again);
const wait = async ms => {
  pass(ms);
  await settle();
};
const press = more => {
  try {
    return { answer: OPS['ask-again']({ agentId: 'nova', rowId: reminders().at(-1)?.entryId, ...more }) };
  } catch (error) {
    return { error: error.message };
  }
};
async function remind(answer = FULL) {
  model.answer = () => answer && JSON.stringify(answer);
  Reminders.asked('nova', 'Shall I order  the tea?');
  await wait(4 * HOUR + 60_000);
}
async function nextMorning() {
  const day = new Date();
  pass(new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, 9).getTime() - day.getTime());
  await settle();
}

pass(8000);
const carriedOn = structuredClone([sent, again()]);
beforeEach(async () => {
  db.askAgain = {};
  running = [];
  await nextMorning();
  db.transcripts = { nova: [], scone: [] };
  delete db.agents.nova.askAgain;
  sent.length = 0;
  model.asked.length = 0;
});
after(stopFakeClock);

test('an answer that was on its way when Brok stopped goes out', () => record('carried on', carriedOn));

test('a reminder comes after four quiet hours', async () => {
  Transcript.append('nova', { kind: 'message', role: 'user', content: 'Get me  some tea' });
  Transcript.append('nova', { kind: 'send-message', message: { type: 'text', content: 'Found one' } });
  Transcript.append('nova', { kind: 'tool-call' });
  model.answer = () => JSON.stringify(FULL);
  Reminders.asked('nova', 'Shall I order  the tea?');
  record('open question', { ...db.askAgain.nova, next: db.askAgain.nova.next - Date.now() });
  await wait(4 * HOUR - 60_000);
  assert.equal(again().length, 0);
  const from = Date.now();
  await wait(60_000);
  record('reminder', [again(), db.askAgain, db.askAgainDay.n]);
  record(
    'reminder: alert',
    Attention.recentAlerts(from).map(({ id, ts, ...alert }) => alert),
  );
  record('reminder: the question', model.asked[0].question.messages[0].content);
});

test('reminders that are not worth it, or cannot be made', async () => {
  await remind({ worth: false });
  record('not worth it', [again(), db.askAgain]);
  await remind(null);
  record('no answer', [again(), db.askAgain.nova.fails, db.askAgain.nova.next - Date.now()]);
  for (let tries = 0; tries < 3; tries++) await wait(31 * 60_000);
  record('no answer four times', [again(), db.askAgain]);
  await nextMorning();
  await remind({ worth: true, options: [{ label: 'Only one' }], pick: 0 });
  record('hardly any words', again());
});

test('no reminder at night, during a job, after an answer or for a room', async () => {
  model.answer = () => JSON.stringify(FULL);
  await wait(10 * HOUR);
  Reminders.asked('nova', 'Now?');
  await wait(5 * HOUR);
  assert.equal(again().length, 0, 'night');
  await nextMorning();
  await wait(60_000);
  assert.equal(again().length, 1, 'morning');
  running = ['nova'];
  await remind();
  assert.equal(again().length, 1, 'a job runs');
  running = [];
  Attention.addPending({ id: 'p', botId: 'nova' });
  await wait(60_000);
  assert.equal(again().length, 1, 'something else waits');
  Attention.removePending('p');
  Transcript.append('nova', { kind: 'message', role: 'user', content: 'Yes' });
  await wait(60_000);
  assert.deepEqual(db.askAgain, {});
  Reminders.asked('room', 'Now?');
  Reminders.asked('nobody', 'Now?');
  assert.deepEqual(db.askAgain, {});
  Reminders.asked('nova', 'Now?');
  Reminders.asked('nova', '');
  assert.deepEqual(db.askAgain, {});
});

test('four reminders a day at most, and a daily one seven times', async () => {
  db.askAgainDay = { day: new Date().toDateString(), n: 4 };
  await remind();
  assert.equal(again().length, 0);
  await nextMorning();
  await wait(60_000);
  assert.deepEqual([again().length, db.askAgainDay.n], [1, 1]);
  db.agents.nova.askAgain = 'daily';
  Reminders.asked('nova', 'Shall I?');
  for (let day = 0; day < 9; day++) {
    await nextMorning();
    await wait(11 * HOUR);
  }
  record('daily', [again().map(({ status, how }) => [status, how]), db.askAgain]);
  record('daily: the second question', model.asked.at(-1).question.messages[0].content.split('\n')[2]);
});

test('hearing from the user closes the reminder', async () => {
  await remind();
  Reminders.asked('nova', 'And now?');
  Reminders.heard('nova');
  record('heard', [again().map(({ status }) => status), db.askAgain]);
  Reminders.heard('scone');
});

test('pressing the buttons', async () => {
  await remind();
  record('press: no such answer', press({ pick: 9 }));
  record('press: no such row', press({ rowId: 'x' }));
  record('press: no such Bot', press({ agentId: 'x' }));
  record('press: nothing to undo', press({ undo: true }));
  record('press: an answer', [press({ pick: '0' }), again()]);
  record('press: twice', press({ pick: 0 }));
  record('press: undo', [press({ undo: true }), again()]);
  pass(10_000);
  assert.deepEqual(sent, []);
  record('press: you choose', [press({ pick: 'you' }), again()]);
  pass(6000);
  record('press: sent', [sent, again()]);
  record('press: undo too late', press({ undo: true }));
  sent.length = 0;
  await nextMorning();
  await remind();
  record('press: leave it', [press({ leave: true }), again().at(-1), sent]);
  record('press: undo leaving', [press({ undo: true }), again().at(-1).status]);
  press({ pick: 0 });
  pass(6000);
  record('press: sent an answer', sent.at(-1));
});

test('how often a Bot reminds', async () => {
  await remind();
  const how = given => {
    try {
      return OPS['ask-again-how'](given);
    } catch (error) {
      return { error: error.message };
    }
  };
  Reminders.asked('nova', 'And?');
  for (const wish of ['daily', 'once', 'never'])
    record(`how: ${wish}`, [
      how({ agentId: 'nova', how: wish }),
      db.agents.nova.askAgain ?? 'unset',
      again().at(-1).how,
      Object.keys(db.askAgain),
    ]);
  record('how: odd', [how({ agentId: 'nova', how: 'often' }), how({ how: 'once' }), Reminders.HOW]);
  Reminders.asked('nova', 'And?');
  await wait(60_000);
  assert.deepEqual(db.askAgain, {}, 'never means never');
});
