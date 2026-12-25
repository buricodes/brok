import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pass, startFakeClock, stopFakeClock } from '../helpers/fake-clock.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { chatRow } from '../helpers/sandbox.mjs';
import { outcomeOf, setStage } from './stage.mjs';

const START = Date.UTC(2030, 0, 7, 10);
const left = {
  type: 'auto-review-approval',
  approval: { requestId: 'apr_old', status: 'pending', summary: 'Left open' },
};
startFakeClock(START);
const { db, Transcript, steady } = await setStage({
  database: {
    transcripts: { nova: [chatRow('row1', { kind: 'send-message', message: left })], scone: [] },
  },
});
const Approvals = await import('../../backend/src/modules/approvals/index.ts');
const { Attention } = Approvals;
const record = useRecording(path.join(import.meta.dirname, 'requests-recorded.json'), steady);
const EXPIRED = structuredClone(db.transcripts.nova);
const cards = () => db.transcripts.nova.map(({ body }) => body.message?.approval || body.content);
const refusal = run => {
  try {
    return { answer: run() };
  } catch (error) {
    return { error: error.message };
  }
};
const push = (more = {}) => ({ command: 'git push', summary: 'Push the code', ...more });
const PUSH = {
  what: [
    { text: 'push code', m: { cmds: [['git', 'push']] } },
    { text: 'push code, but not to main', m: { cmds: [['git', 'push']], notMain: true }, only: 'free' },
  ],
  how: ['free', 'ask', 'never'],
};
const open = () => Attention.listPending().map(item => item.requestId);

beforeEach(() => {
  Approvals.expireFor('nova');
  Approvals.expireFor('scone');
  db.transcripts.nova = [];
  db.settings = { mainAgentId: 'brok' };
});
after(stopFakeClock);

test('a request left open when Brok stopped is over', () => {
  record('left open', EXPIRED);
  assert.deepEqual(open(), []);
});

test('the ways to answer a request', async () => {
  for (const resolution of [undefined, 1, 2, 3, 7]) {
    const work = Approvals.askFirst('nova', push({ reason: 'To share it', said: 'x'.repeat(300) }));
    const [id] = open();
    record(`pending: ${resolution}`, Attention.listPending());
    assert.equal(Approvals.resolve('apr_unknown', 1), false);
    assert.equal(Approvals.resolve(id, resolution), true);
    assert.equal(Approvals.resolve(id, resolution), false);
    record(`answer: ${resolution}`, { goes: await work, cards: cards(), open: open() });
    db.transcripts.nova = [];
  }
});

test('always also makes a rule, when the request may become one', async () => {
  for (const how of [PUSH.how, ['ask', 'never']]) {
    const work = Approvals.askFirst('nova', push({ shell: true, offer: { ...PUSH, how } }));
    Approvals.resolve(open()[0], 3);
    record(`always: ${how}`, { goes: await work, cards: cards(), rules: db.settings.botRules });
    db.transcripts.nova = [];
    db.settings.botRules = [];
  }
});

test('a request with a key follows rules and old choices', async () => {
  const ask = more => Approvals.askFirst('nova', push({ key: 'mac:open', ...more }));
  db.settings.alwaysAllow = ['mac:open'];
  assert.equal(await ask(), true);
  db.settings.alwaysAllow = [];
  const work = ask({ what: 'open apps on your Mac' });
  Approvals.keepRule({ requestId: open()[0], how: 'never' });
  assert.equal(await work, false);
  assert.equal(await ask(), false);
  record('key: never', { cards: cards(), rules: db.settings.botRules });
  db.settings.botRules[0].level = 'free';
  assert.equal(await ask(), true);
  db.settings.botRules[0].level = 'ask';
  const again = ask();
  assert.equal(open().length, 1);
  Approvals.resolve(open()[0], 1);
  assert.equal(await again, true);
});

test('from now on', async () => {
  for (const [name, wish] of Object.entries({
    'this Bot, free': { who: 0, what: 0, how: 'free' },
    'every Bot, never': { who: 1, what: 0, how: 'never' },
    'every Bot, not to main': { who: '1', what: '1', how: 'free' },
    'ask stays open': { how: 'ask' },
    'not to main, never': { what: 1, how: 'never' },
    'an unknown choice': { what: 5, how: 'free' },
    'an unknown level': { how: 'often' },
  })) {
    const work = Approvals.askFirst('nova', push({ offer: PUSH }));
    const [requestId] = open();
    const kept = refusal(() => Approvals.keepRule({ requestId, ...wish }));
    const ended = await outcomeOf(work);
    record(`from now on: ${name}`, { kept, ended, cards: cards(), rules: db.settings.botRules });
    Approvals.expireFor('nova');
    db.transcripts.nova = [];
    db.settings.botRules = [];
  }
  record(
    'from now on: too late',
    refusal(() => Approvals.keepRule({ requestId: 'gone', how: 'free' })),
  );
});

test('taking the rule of a card back', async () => {
  const drop = entryId => refusal(() => Approvals.dropRule({ agentId: 'nova', entryId }));
  const work = Approvals.askFirst('nova', push({ offer: PUSH }));
  Approvals.keepRule({ requestId: open()[0], how: 'free' });
  await work;
  const { entryId } = db.transcripts.nova[0];
  record('back: a rule', { said: drop(entryId), cards: cards(), rules: db.settings.botRules });
  record('back: twice', drop(entryId));
  record('back: no such row', drop('nothing'));
});

test('a rule of a connected app is kept by the app', async () => {
  const levels = [];
  const offer = { what: [{ text: 'change pages' }], how: PUSH.how, set: how => levels.push(how) };
  const work = Approvals.askFirst('nova', push({ offer }));
  Approvals.keepRule({ requestId: open()[0], who: 1, how: 'never' });
  assert.equal(await work, false);
  const { entryId } = db.transcripts.nova[0];
  const drop = () => refusal(() => Approvals.dropRule({ agentId: 'nova', entryId }));
  record('app: kept', { cards: cards(), rules: db.settings.botRules, levels });
  record('app: back', { said: drop(), cards: cards(), levels });
  Transcript.update('nova', db.transcripts.nova[0], {
    message: { type: 'auto-review-approval', approval: { requestId: 'apr_x', rule: { id: '' } } },
  });
  record('app: after a restart', drop());
});

test('typing yes or no', async () => {
  const words = [
    ...['yes', 'Yes!', 'ok.', 'go ahead', 'yes, do it', 'no', 'Don’t', "don't do it", 'nope.'],
    ...['yes but later', 'maybe', '', 'no way'],
  ];
  for (const text of words) {
    const work = Approvals.askFirst('nova', push());
    pass(1500);
    const taken = Approvals.answered('nova', text);
    record(`typed: ${text}`, { taken, ended: await outcomeOf(work), cards: cards() });
    Approvals.expireFor('nova');
    db.transcripts.nova = [];
  }
});

test('a typed yes only counts for the one request the user can see', async () => {
  const works = [Approvals.askFirst('nova', push())];
  assert.equal(Approvals.answered('nova', 'yes'), false, 'too soon');
  pass(1499);
  assert.equal(Approvals.answered('nova', 'yes'), false, 'still too soon');
  pass(1);
  assert.equal(Approvals.answered('scone', 'yes'), false, 'another Bot');
  const said = Transcript.append('nova', { kind: 'message', role: 'assistant', content: 'Also this' });
  assert.equal(Approvals.answered('nova', 'yes'), false, 'something came after it');
  db.transcripts.nova = db.transcripts.nova.filter(row => row !== said);
  works.push(Approvals.askFirst('nova', push()));
  pass(2000);
  assert.equal(Approvals.answered('nova', 'yes'), false, 'two are open');
  Approvals.resolve(open()[1], 2);
  db.transcripts.nova.pop();
  Transcript.append('nova', { kind: 'tool-call' });
  assert.equal(Approvals.answered('nova', 'yes'), true, 'a step in between does not count');
  assert.deepEqual(await Promise.all(works), [true, false]);
});

test('requests end with the job of their Bot', async () => {
  const works = [Approvals.askFirst('nova', push()), Approvals.askFirst('scone', push())];
  Approvals.expireFor('nova');
  assert.equal(await works[0], false);
  record('ended', { cards: cards(), open: Attention.listPending() });
  Approvals.expireFor('scone');
  assert.equal(await works[1], false);
});

test('modes and tasks', () => {
  assert.equal(Approvals.modeOf(), 1);
  assert.deepEqual(db.settings.autoReview, {
    isEnabled: true,
    allowInstructions: [],
    blockInstructions: [],
    approvalMode: 1,
  });
  const reads = {};
  for (const [name, change] of Object.entries({
    'read only': { approvalMode: 2 },
    everything: { approvalMode: 3 },
    'no number': { approvalMode: 0 },
    'switched off': { isEnabled: false },
  })) {
    Object.assign(Approvals.rules(), change);
    const runs = ['ask', 'auto', 'full', undefined].map(access => {
      db.agents.nova.access = access;
      return Approvals.runsEverything('nova');
    });
    reads[name] = [Approvals.modeOf(), Approvals.readOnly(), runs, Approvals.runsEverything('nobody')];
  }
  record('modes', reads);
  Approvals.setTask('nova', 'Tidy up');
  assert.equal(Approvals.taskOf('nova'), 'Tidy up');
  Approvals.setTask('nova', null);
  assert.equal(Approvals.taskOf('nova'), '');
  assert.equal(Approvals.taskOf('nobody'), '');
});
