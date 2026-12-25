import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { clock, db, goTo, HOUR, MINUTE, openStage, pass, plain, Routines, stop, turns } from './stage.mjs';

after(stop);
const { Mishaps } = Routines;
const reasons = id => db.routines[id].runs.map(run => run.reason);
const START = '2026-03-10 09:00';
const holdOf = more => ({
  kind: 'blocked',
  what: 'Turned away.',
  site: 'Reddit',
  url: '',
  app: '',
  mail: '',
  tries: [clock(START)],
  since: clock(START),
  missed: 0,
  next: clock('2026-03-10 09:20'),
  extra: '',
  ...more,
});

test('leaving out today waits for the first run of tomorrow, and can be taken back', () => {
  openStage(START, { news: { schedule: '0 */3 * * *', hold: holdOf() } });
  const shown = Routines.holdMove('news', 'skip');
  const tomorrow = clock('2026-03-11 03:00');
  assert.equal(db.routines.news.hold.next, tomorrow);
  assert.equal(db.routines.news.hold.was, clock('2026-03-10 09:20'));
  assert.equal(shown.hold.skip, true);
  assert.deepEqual(shown.hold.ahead, []);
  goTo('2026-03-10 18:30');
  assert.equal(turns.length, 0);
  assert.equal(db.routines.news.hold.missed, 3);
  Routines.holdMove('news', 'back');
  assert.equal(db.routines.news.hold.next, Date.now() + MINUTE);
  assert.ok(!('was' in db.routines.news.hold) && !('skip' in db.routines.news.hold));
  pass(MINUTE + 20_000);
  assert.deepEqual(reasons('news'), ['retry']);
});

test('after a day that was left out the run counts as a planned one', () => {
  openStage(START, { news: { hold: holdOf({ kind: 'error' }) } });
  Routines.holdMove('news', 'skip');
  goTo('2026-03-11 09:01');
  assert.deepEqual(reasons('news'), ['schedule']);
});

test('a routine without a time waits until nine tomorrow', () => {
  openStage(START, { link: { schedule: '@webhook', hold: holdOf() } });
  Routines.holdMove('link', 'skip');
  assert.equal(db.routines.link.hold.next, clock('2026-03-11 09:00'));
});

test('signed in again: the run catches up what was missed', () => {
  openStage(START, {
    news: { hold: holdOf({ kind: 'signin', missed: 2, next: clock('2026-03-11 09:00'), extra: 'Mail one' }) },
  });
  Routines.holdMove('news', 'signed');
  assert.deepEqual(reasons('news'), ['caught']);
  const since = new Date(clock(START)).toLocaleString('en-GB');
  assert.ok(
    turns[0].text.includes(
      `You can get in again. Since ${since} this routine could not do its work and 2 more runs were left out. Do what was missed as well, in this one run.\n\nMail one`,
    ),
  );
  assert.throws(() => Routines.holdMove('news', 'now'), /It is already running/);
});

test('run it now uses what was waiting, and says when the Bot cannot', () => {
  openStage(START, { news: { hold: holdOf({ extra: 'Mail one' }) }, free: {} });
  Routines.holdMove('news', 'now');
  assert.deepEqual(reasons('news'), ['retry']);
  assert.ok(turns[0].text.includes('\n\nMail one\n\n'));
  Routines.holdMove('free', 'now');
  assert.deepEqual(reasons('free'), ['manual']);
  db.control = { pausedAll: false, paused: { nova: 1 }, caps: {}, botCaps: {} };
  assert.throws(
    () => Routines.holdMove('news', 'signed'),
    /Nova cannot run right now: it is paused or out of usage/,
  );
  assert.throws(() => Routines.holdMove('nobody', 'skip'), /That routine is not there any more/);
});

test('when an app is back every routine that waited for it runs, one after the other', () => {
  const waiting = { hold: holdOf({ kind: 'signin', app: 'notion', next: clock('2026-03-11 09:00') }) };
  openStage(START, {
    one: { schedule: '@morning', ...plain(waiting) },
    two: { schedule: '@morning', ...plain(waiting) },
    off: { isEnabled: false, ...plain(waiting) },
    other: { schedule: '@morning', hold: holdOf({ app: 'linear', next: clock('2026-03-11 09:00') }) },
  });
  Mishaps.isBack({ app: 'notion' });
  assert.equal(turns.length, 0);
  pass(1);
  assert.deepEqual([reasons('one'), reasons('two')], [['caught'], []]);
  assert.ok(turns[0].text.includes('this routine could not do its work. Do what was missed'));
  pass(1500);
  assert.deepEqual([reasons('one'), reasons('two')], [['caught'], ['caught']]);
  assert.deepEqual([reasons('off'), reasons('other')], [[], []]);
});

test('when an email account is back its routines only stop waiting', () => {
  openStage(START, {
    mail: { schedule: '@email', hold: holdOf({ kind: 'signin', mail: 'sam@example.com', next: 0 }) },
  });
  Mishaps.isBack({ mail: 'sam@example.com' });
  assert.equal(db.routines.mail.hold, undefined);
  pass(HOUR);
  assert.equal(turns.length, 0);
});

test('how long to wait depends on what went wrong', () => {
  const at = 1_000_000;
  const problem = { kind: 'blocked', what: '', site: 'Reddit', url: '', app: '', mail: '' };
  const first = Mishaps.after(undefined, problem, at);
  assert.equal(first.next, at + 20 * MINUTE);
  const other = Mishaps.after(first, { ...problem, site: 'X' }, at + 5);
  assert.deepEqual([other.tries, other.since], [[at + 5], at + 5]);
  let hold = { ...first, missed: 4 };
  for (let count = 0; count < 10; count++) hold = Mishaps.after(hold, problem, at + count);
  assert.equal(hold.tries.length, 8);
  assert.equal(hold.missed, 4);
  assert.equal(hold.next, 0);
  assert.equal(Mishaps.after(undefined, { ...problem, kind: 'signin' }, at).next, at + 24 * HOUR);
  assert.equal(Mishaps.after(undefined, { ...problem, kind: 'missing' }, at).next, 0);

  assert.equal(Mishaps.waits(undefined, at), false);
  assert.equal(Mishaps.waits({ ...first, next: 0 }, at), false);
  assert.equal(Mishaps.waits(first, at), true);
  assert.equal(Mishaps.waits(first, first.next), false);
  assert.ok(!Mishaps.waits({ ...first, kind: 'error' }, at));
  assert.ok(Mishaps.waits({ ...first, kind: 'error', skip: true }, at));

  assert.deepEqual(Mishaps.plan(first), [first.next, first.next + 70 * MINUTE]);
  assert.deepEqual(Mishaps.plan({ ...first, tries: [1, 2, 3] }, first.next + HOUR), [first.next + HOUR]);
  assert.deepEqual(Mishaps.plan({ ...first, skip: true }), []);
  assert.deepEqual(Mishaps.plan(undefined), []);
});

test('a report from a Bot is cleaned before it is kept', () => {
  Mishaps.tell('nova', { kind: 'odd', what: ` a\n b ${'x'.repeat(300)}`, site: 's', url: 'javascript:1' });
  const told = Mishaps.take('nova');
  assert.equal(told.kind, 'error');
  assert.equal(told.what.length, 240);
  assert.ok(told.what.startsWith('a b x') && told.what.endsWith('…'));
  assert.equal(told.url, '');
  assert.equal(Mishaps.take('nova'), null);
  assert.deepEqual(Mishaps.KINDS, ['blocked', 'signin', 'missing', 'error']);
  assert.equal(Mishaps.plainError('The Bot hit an error: ENOTFOUND x'), 'Brok could not reach the internet.');
  assert.equal(Mishaps.plainError('Claude Code exited: boom'), 'boom');
  assert.equal(Mishaps.plainError(undefined), '');
});
