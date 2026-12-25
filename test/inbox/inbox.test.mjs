import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pass, settle, startFakeClock, stopFakeClock } from '../helpers/fake-clock.mjs';
import { useFakeQuickModel } from '../helpers/fake-quick-model.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { chatRow, useSandbox } from '../helpers/sandbox.mjs';

process.env.TZ = 'Europe/London';
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const box = useSandbox({ BROK_NOTCH_URL: 'http://127.0.0.1:1' });
const model = useFakeQuickModel();
const steady = text => text.replace(/\b(in|card)_[a-z0-9]{10,}/g, '$1_ID');
const record = useRecording(path.join(import.meta.dirname, 'inbox.json'), steady);
let title;
let db;
let Inbox;
let Daily;
let Attention;
let routes;
const same = (name, value) => record(`${title}: ${name}`, value);
const post = (address, input = {}) => routes.posts[address]({ input });
const open = address => routes.open[address]({ query: new URLSearchParams() });

before(async () => {
  box.writeConfig({ boxes: false, ...model.settings });
  fs.writeFileSync(path.join(box.folder, 'mascot.token'), 'made-up');
  box.writeDatabase({
    agents: {
      brok: { id: 'brok', name: 'Brok', kind: 1 },
      nova: { id: 'nova', name: 'Nova', kind: 1 },
      loud: { id: 'loud', name: 'Loud', kind: 1, notify: 'important' },
      quiet: { id: 'quiet', name: 'Quiet', kind: 1, notify: 'mute' },
    },
    settings: { mainAgentId: 'brok' },
    transcripts: {},
    memories: [{ id: 'mem_1', text: 'Likes tea', agentId: 'nova', createdAt: 1 }],
  });
  startFakeClock(new Date(2026, 5, 1, 7).getTime());
  ({ db } = await import('../../backend/src/lib/store.ts'));
  Inbox = await import('../../backend/src/modules/inbox/index.ts');
  Daily = await import('../../backend/src/modules/inbox/daily/index.ts');
  ({ Attention } = await import('../../backend/src/modules/approvals/index.ts'));
  routes = await import('../../backend/src/modules/inbox/routes.ts');
});
after(stopFakeClock);
beforeEach(context => {
  title = context.name;
  db.inbox = [];
  db.inboxFeedback = {};
  db.transcripts = {};
  for (const field of ['lastBriefAt', 'lastBriefDay', 'lastIdeasDay']) delete db[field];
  model.asked.length = 0;
  model.cards.length = 0;
});

const news = (name, more = {}) =>
  Inbox.add({ botId: 'nova', section: 'heads', title: name, message: `About ${name}`, ...more });

test('items', () => {
  same('added', news('One'));
  same('with everything', news('m', { message: 'm'.repeat(2100), key: 'k', level: 'attention', feed: true }));
  same('of a Bot that is gone', Inbox.add({ botId: 'gone', section: 'errors' }));
  pass(MINUTE);
  same('the same again', Inbox.add({ botId: 'nova', section: 'heads', key: 'k', message: 'New words' }));
  pass(DAY);
  assert.equal(news('m', { key: 'k' }).count, 1);
  assert.equal(db.inbox.length, 4);
  for (let count = 0; count < 300; count++) news(`Many ${count}`);
  assert.equal(db.inbox.length, 300);
  assert.equal(db.inbox[0].title, 'Many 299');
});

test('errors that are over', () => {
  Inbox.recovered('nova');
  const item = news('Down', { section: 'errors', key: 'down' });
  Inbox.recovered('brok');
  assert.equal(item.recoveredAt, undefined);
  Inbox.recovered('nova');
  assert.equal(item.recoveredAt, Date.now());
  assert.notEqual(news('Down', { section: 'errors', key: 'down' }).id, item.id);
});

test('inbox and Feed', () => {
  const kinds = {
    'quiet news': {},
    'important news': { level: 'attention' },
    'a routine': { section: 'done', key: 'routine:1' },
    'something done': { section: 'done' },
    'an error': { section: 'errors' },
    'told to be Feed': { section: 'errors', feed: true },
    'told not to be': { feed: false },
  };
  for (const [name, more] of Object.entries(kinds)) news(name, more);
  same(
    'what is Feed',
    Inbox.list().map(item => [item.title, item.feed]),
  );
  same('counts', [Inbox.unread(), Inbox.feedUnread()]);
  same('fresh', [Inbox.freshFeed(0).length, Inbox.freshFeed(Date.now()).length]);
  Inbox.markBriefed(Inbox.freshFeed(0).slice(1));
  same('after a brief', [Inbox.unread(), Inbox.feedUnread(), Inbox.freshFeed(0).length]);
  same('page', open('/brok/inbox'));
});

test('who is heard', () => {
  const heard = {};
  for (const bot of ['nova', 'loud', 'quiet', 'gone'])
    for (const given of [undefined, { level: 'attention' }, { section: 'errors' }, { section: 'needs' }])
      heard[`${bot} ${JSON.stringify(given)}`] = Inbox.audible(bot, given);
  same('heard', heard);
});

test('what the page can do', () => {
  const [one, two] = [news('One'), news('Two')];
  Attention.addPending({ id: 'q1', botId: 'nova', summary: 'Which?' });
  same('waiting', open('/brok/pending'));
  Attention.removePending('q1');
  same('read one', post('/brok/inbox/read', { id: one.id }));
  same('unread one', post('/brok/inbox/read', { id: one.id, unread: true }));
  same('state', [one, db.inboxFeedback]);
  post('/brok/inbox/read');
  assert.equal(Inbox.feedUnread(), 0);
  same('more', post('/brok/inbox/feedback', { id: one.id, verdict: 'more' }));
  same('less', post('/brok/inbox/feedback', { id: two.id, verdict: 'less' }));
  same('odd', post('/brok/inbox/feedback', { id: two.id, verdict: 'odd' }));
  same('gone', post('/brok/inbox/feedback', { id: 'in_no', verdict: 'less' }));
  same('kept', [db.inbox, db.inboxFeedback]);
  post('/brok/inbox/remove', { id: one.id });
  assert.deepEqual(
    db.inbox.map(item => item.id),
    [two.id],
  );
  news('Oops', { section: 'errors' });
  post('/brok/inbox/clear', { section: 'errors' });
  assert.equal(db.inbox.length, 1);
  post('/brok/inbox/clear');
  assert.equal(db.inbox.length, 0);
});

test('what the user liked', () => {
  same('nothing yet', [Inbox.feedbackNote('nova'), Inbox.tasteNote()]);
  for (let count = 0; count < 45; count++) {
    const item = news(`Post   ${count} ${'x'.repeat(count * 5)}`, { botId: count % 3 ? 'nova' : 'loud' });
    Inbox.feedback(item.id, ['more', 'less', 'opened', 'opened'][count % 4]);
    pass(MINUTE);
  }
  const again = news('Post 1');
  Inbox.feedback(again.id, 'opened');
  Inbox.feedback(again.id, 'opened');
  Inbox.feedback(again.id, 'more');
  Inbox.feedback(news('', { message: 'Only words' }).id, 'less');
  same('for a Bot', Inbox.feedbackNote('nova'));
  same('for the brief', Inbox.tasteNote());
  for (let count = 0; count < 45; count++) Inbox.feedback(news(`Other ${count}`).id, 'more');
  assert.equal(db.inboxFeedback.nova.length, 40);
});

test('the daily brief', async () => {
  same('nothing new', await post('/brok/brief/now'));
  const { id } = news('Liked');
  Inbox.feedback(id, 'more');
  ['Two', 'Three', 'Four', 'Five', 'Six'].forEach(name => news(name));
  model.answer = () =>
    'Sure: {"intro":" A calm day. ","picks":[{"n":1,"why":" It matters "},{"n":"3"},{"n":99}]}';
  const first = post('/brok/brief/now');
  same('one at a time', await post('/brok/brief/now'));
  same('made', await first);
  same('what is asked', model.asked);
  same('kept', [db.inbox, db.lastBriefDay, db.lastBriefAt]);
  same('alert', Attention.recentAlerts(0).at(-1));
  pass(MINUTE);
  news('Later', { title: '' });
  news('Often', { key: 'often' });
  news('Often', { key: 'often' });
  for (const answer of [null, '{"picks":[]}', 'no words']) {
    model.answer = () => answer;
    for (const item of db.inbox) if (/Later|Often/.test(item.message)) item.briefed = false;
    same(`without a model, ${answer}`, [await post('/brok/brief/now'), db.inbox[0].message]);
    db.lastBriefAt = 0;
  }
});

const ask = (id, content, more = {}) =>
  chatRow(id, { kind: 'message', role: 'user', content, timestampMs: Date.now(), ...more });

test('ideas for the day', async () => {
  db.transcripts.brok = [
    ask('r1', '[voice] Find   a hotel'),
    ask('r2', 'From a Bot', { fromAgent: 'nova' }),
    ask('r3', 'An answer', { role: 'assistant' }),
    ask('r4', 'Long ago', { timestampMs: Date.now() - 8 * DAY }),
  ];
  db.routines = {
    a: { id: 'a', agentId: 'nova', name: 'Daily news', prompt: 'x', isEnabled: true },
    b: { id: 'b', agentId: 'nova', name: '', prompt: 'Look at the sky', isEnabled: true },
    c: { id: 'c', agentId: 'nova', name: 'Off', isEnabled: false },
  };
  news('Fresh');
  model.answer = () =>
    '{"ideas":[{"title":"Book it","ask":"Book the hotel"},{"title":""},{"title":"Two","ask":"Do two"}]}';
  const first = post('/brok/ideas/now');
  same('one at a time', await post('/brok/ideas/now'));
  same('made', await first);
  same('what is asked', model.asked);
  same('kept', [db.inbox[0], db.lastIdeasDay]);
  same('card', model.cards);
  model.answer = () => '{"ideas":[]}';
  same('none', await post('/brok/ideas/now'));
  model.answer = () => 'no words';
  await assert.rejects(post('/brok/ideas/now'), SyntaxError);
  model.answer = () => '{"ideas":[{"title":"Quiet","ask":"Quietly"}]}';
  same('without a card', [await Daily.Ideas.make({ show: false }), model.cards.length]);
  db.routines = {};
});

test('once a day after eight', async () => {
  model.answer = () => '{"intro":"Hi","picks":[{"n":0,"why":"x"}],"ideas":[{"title":"A","ask":"B"}]}';
  Daily.start();
  news('Early');
  db.transcripts.brok = ['one', 'two', 'three'].map((words, index) => ask(`r${index}`, words));
  const madeBy = () => db.inbox.map(item => item.title);
  const later = async ms => {
    pass(ms);
    await settle(60);
  };
  const hour = new Date().getHours();
  await later((24 - hour) * 60 * MINUTE + 7 * 60 * MINUTE);
  db.lastBriefDay = new Date().toDateString();
  db.lastIdeasDay = new Date().toDateString();
  db.inbox = [];
  pass(MINUTE);
  news('Before eight');
  await later(DAY - 30 * MINUTE);
  same('before eight', madeBy());
  assert.equal(Daily.Ideas.due(), false);
  await later(2 * 60 * MINUTE);
  same('after eight', madeBy().sort());
  await later(60 * MINUTE);
  same('not again', madeBy().length);
  db.transcripts.brok.pop();
  delete db.lastIdeasDay;
  assert.equal(Daily.Ideas.due(), false);
});
