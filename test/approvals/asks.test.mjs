import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pass, startFakeClock, stopFakeClock } from '../helpers/fake-clock.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { outcomeOf, setStage } from './stage.mjs';

startFakeClock(Date.UTC(2030, 0, 7, 10));
const { box, db, Transcript, steady } = await setStage();
const { Attention, Forms, HandOff, Questions, Secrets } =
  await import('../../backend/src/modules/approvals/index.ts');
const record = useRecording(path.join(import.meta.dirname, 'asks-recorded.json'), steady);
const rows = () => db.transcripts.nova.map(row => row.body);
const lastRow = () => db.transcripts.nova.at(-1).entryId;
const seen = async (name, work, more = {}) =>
  record(name, { ended: await outcomeOf(work), rows: rows(), waits: Attention.listPending(), ...more });
const envFile = path.join(box.folder, 'bots/nova/.secrets.env');

beforeEach(() => (db.transcripts.nova = []));
after(stopFakeClock);

test('a question with answers to pick from', async () => {
  const options = ['Tea', { label: 'Coffee', description: 'With milk' }, { label: 'Water', description: '' }];
  const work = Questions.ask('nova', { question: 'What to drink?', options, multi_select: true });
  await seen('question: open', work);
  assert.ok(Questions.isWaiting('nova'));
  assert.equal(Questions.answer('nova', 'Tea', 'another row'), false);
  assert.equal(Questions.answer('scone', 'Tea'), false);
  assert.equal(Questions.answer('nova', 'Tea', lastRow()), true);
  await seen('question: answered', work);
  assert.equal(Questions.isWaiting('nova'), false);
  assert.equal(Questions.answer('nova', 'Tea'), false);
  const first = Questions.ask('nova', { question: 'One?' });
  const second = Questions.ask('nobody', { question: 'Two?' });
  const third = Questions.ask('nova', { question: 'Three?' });
  await seen('question: superseded', first);
  Questions.cancel('nova');
  Questions.cancel('nobody');
  Questions.cancel('scone');
  record('question: cancelled', [await third, await second]);
});

const FIELDS = [
  { id: 'name', label: 'Your name', required: true, placeholder: 'Sam', defaultValue: 0 },
  { name: 'mail', type: 'email' },
  { type: 'password', label: 'Password' },
  { id: 'code', type: 'otp' },
  { id: 'hidden', secret: true },
  { id: 'odd', type: 'colour' },
  { id: 'size', type: 'select', options: ['S', { value: 2, label: 'M' }, { value: 'L' }] },
  { id: 'empty', type: 'select' },
];

test('a form', async () => {
  const given = [];
  const onValues = values => given.push(values);
  const open = () =>
    Forms.ask('nova', { title: 'Sign up', instruction: 'Please', fields: FIELDS }, { onValues });
  const work = open();
  await seen('form: open', work);
  assert.ok(Forms.isWaiting('nova'));
  assert.equal(Forms.submit('nova', 'another row', {}), false);
  assert.equal(Forms.submit('scone', '', {}), false);
  const values = { name: 'Sam', mail: '', f2: 'made up', code: '1', hidden: undefined, size: 'L' };
  assert.equal(Forms.submit('nova', lastRow(), values), true);
  await seen('form: sent', work, { given });
  assert.equal(Forms.submit('nova', '', values), false);
  db.transcripts.nova = [];
  const blank = open();
  Forms.submit('nova', '');
  await seen('form: blank', blank);
  db.transcripts.nova = [];
  const onlySecret = open();
  Forms.submit('nova', '', { code: '1' });
  record('form: only a secret', await onlySecret);
});

test('a form that is not filled', async () => {
  assert.equal(Forms.dismiss('nova', ''), false);
  for (const mode of [undefined, 'escalated', 'odd']) {
    const work = Forms.ask('nova', { fields: 'none' });
    assert.equal(Forms.dismiss('nova', 'another row', mode), false);
    assert.equal(Forms.dismiss('nova', '', mode), true);
    await seen(`form: closed, ${mode}`, work);
    db.transcripts.nova = [];
  }
  const first = Forms.ask('nova', {});
  const second = Forms.ask('nova', {});
  await seen('form: superseded', first);
  Forms.cancel('nova');
  Forms.cancel('nova');
  await seen('form: cancelled', second);
});

test('a secret of a Bot', async () => {
  const names = ['MY_KEY', 'my_key', '1KEY', '_KEY2', 'K'.repeat(65), 'KEY-1', ''];
  record(
    'secret: names',
    names.filter(name => Secrets.validName(name)),
  );
  assert.throws(() => Secrets.request('nova', { name: 'my key' }), /must look like MY_API_KEY/);
  assert.deepEqual(Secrets.load('nova'), {});
  const work = Secrets.request('nova', { name: 'SHOP_KEY', label: 'Key of the shop', help: 'In Settings' });
  await seen('secret: open', work);
  assert.equal(Secrets.submit('another row', 'x'), false);
  assert.equal(Secrets.submit(lastRow(), 'made "up"\nvalue=1'), true);
  assert.equal(Secrets.submit(lastRow(), 'x'), false);
  await seen('secret: given', work, { file: fs.readFileSync(envFile, 'utf8') });
  assert.equal(fs.statSync(envFile).mode & 0o777, 0o600);
  const second = Secrets.request('nova', { name: 'MAIL_KEY' });
  Secrets.submit(lastRow(), 'second');
  await second;
  record('secret: both', [Secrets.load('nova'), Secrets.names('nova'), fs.readFileSync(envFile, 'utf8')]);
  const third = Secrets.request('nova', { name: 'NO_KEY' });
  const other = Secrets.request('scone', { name: 'NO_KEY' });
  Secrets.cancel('nova');
  await seen('secret: cancelled', third);
  Secrets.cancel('scone');
  await other;
  assert.deepEqual(Secrets.names('scone'), []);
});

test('the computer handed to the user', async () => {
  const live = [];
  const off = Transcript.onLive((id, on) => live.push([id, on]));
  for (const trigger of [undefined, 1, 3, 'dismissed']) {
    const work = HandOff.request('nova', 'Log in to the shop.');
    record(`hand off: open, ${trigger}`, HandOff.current('nova'));
    const { requestId } = HandOff.current('nova');
    assert.equal(HandOff.end('nova', 'another', trigger), false);
    assert.equal(HandOff.end('nova', requestId, trigger), true);
    assert.equal(HandOff.end('nova', requestId, trigger), false);
    await seen(`hand off: ended, ${trigger}`, work);
    db.transcripts.nova = [];
  }
  const first = HandOff.request('nova', 'One');
  const second = HandOff.request('nova', 'Two');
  await seen('hand off: superseded', first);
  pass(20 * 60_000 - 1);
  assert.ok(HandOff.current('nova'));
  pass(1);
  await seen('hand off: too late', second);
  assert.equal(HandOff.current('nova'), null);
  const third = HandOff.request('nova', 'Three');
  HandOff.cancel('nova');
  HandOff.cancel('nova');
  record('hand off: cancelled', [await third, live]);
  off();
  Transcript.setLive('nova', false);
});

test('alerts and what waits for the user', () => {
  const needed = [];
  const from = Date.now();
  pass(1);
  Attention.onNeed(id => needed.push(id));
  Attention.needs();
  Attention.needs('nova');
  const plain = Attention.pushAlert();
  assert.match(plain.id, /^al_\d+$/);
  record('alert: plain', { ...plain, id: '' });
  for (let i = 0; i < 65; i++) Attention.pushAlert({ title: `Alert ${i}`, botId: 'nova' });
  const recent = Attention.recentAlerts(from);
  record('alert: recent', [recent.length, recent[0].title, Attention.recentAlerts(Date.now()).length]);
  assert.equal(Attention.recentAlerts('odd').length, 60);
  assert.match(Attention.addPending(), /^pend_\d+$/);
  pass(1);
  assert.equal(Attention.addPending({ id: 'b', botId: 'nova', ts: 5 }), 'b');
  Attention.addPending({ id: 'a', botId: 'scone' });
  assert.deepEqual(
    Attention.listPending().map(({ botId }) => botId),
    ['nova', '', 'scone'],
  );
  Attention.clearPendingFor('nova');
  Attention.removePending('a');
  Attention.removePending('a');
  const [left] = Attention.listPending();
  record('waiting: plain', { ...left, id: '' });
  Attention.removePending(left.id);
  assert.deepEqual(needed, ['nova', 'nova', 'scone']);
});
