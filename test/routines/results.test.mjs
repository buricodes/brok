import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import {
  alerts,
  clock,
  db,
  goTo,
  HOUR,
  MINUTE,
  notices,
  openStage,
  pass,
  plain,
  reports,
  Routines,
  stop,
  turns,
} from './stage.mjs';

after(stop);
const { Mishaps } = Routines;
const reasons = id => db.routines[id].runs.map(run => run.reason);
const run = (id, why, said, ok = true) => {
  const before = turns.length;
  const answer = Routines.runNow(id, why);
  if (turns.length > before) turns.at(-1).onDone(ok, said);
  return answer;
};
const withoutIds = value => plain(value).map(({ id, ...rest }) => rest);

test('a good run is stored with its time, cost and what it said', () => {
  openStage('2026-03-10 09:00', { news: {} });
  Routines.runNow('news', 'schedule');
  pass(3 * MINUTE);
  db.usage = [{ at: Date.now() - 1000, agentId: 'nova', source: 'automation', costUsd: 0.42 }];
  turns[0].onDone(true, '\n  Two good finds\nand more');
  const routine = plain(db.routines.news);
  assert.deepEqual(withoutIds(routine.runs), [
    {
      startedAt: clock('2026-03-10 09:00'),
      reason: 'schedule',
      status: 'completed',
      finishedAt: clock('2026-03-10 09:03'),
      quiet: false,
      costUsd: 0.42,
    },
  ]);
  assert.deepEqual(routine.recent, [
    { at: clock('2026-03-10 09:00'), ok: true, said: '\n  Two good finds\nand more' },
  ]);
  assert.equal(routine.hold, undefined);
  assert.equal(routine.failStreak, undefined);
  assert.deepEqual(reports, [
    { agentId: 'nova', name: 'Routine news', said: '\n  Two good finds\nand more' },
  ]);
  assert.deepEqual(withoutIds(db.inbox), [
    {
      at: clock('2026-03-10 09:03'),
      botId: 'nova',
      botName: 'Nova',
      section: 'done',
      title: 'Routine news',
      message: '  Two good finds',
      key: 'routine:news',
      level: 'info',
      count: 1,
      read: false,
    },
  ]);
});

test('a run that found nothing is quiet, and one that said nothing is still told', () => {
  openStage('2026-03-10 09:00', { news: {} });
  for (const said of ['Nothing new today.', 'No fresh posts', 'All quiet', 'Found nothing', undefined])
    run('news', 'schedule', said);
  assert.deepEqual(
    db.routines.news.runs.map(one => one.quiet),
    [true, true, true, true, false],
  );
  assert.equal(db.inbox.length, 1);
  assert.equal(db.inbox[0].count, 5);
  assert.equal(db.inbox[0].message, 'Finished.');
  assert.deepEqual(
    db.routines.news.recent.map(one => one.said),
    ['All quiet', 'Found nothing', ''],
  );
});

test('fifty runs and three reports of at most 1500 characters are kept', () => {
  openStage('2026-03-10 09:00', { news: {} });
  for (let count = 0; count < 53; count++) run('news', 'schedule', `${count} `.repeat(1000));
  const { runs, recent } = db.routines.news;
  assert.equal(runs.length, 50);
  assert.equal(recent.length, 3);
  assert.equal(recent[2].said.length, 1500);
  assert.match(recent[0].said, /^50 /);
});

test('the seed tells the Bot why it runs and what came before', () => {
  openStage('2026-03-10 09:00', { news: {} });
  Routines.runNow('news', 'schedule');
  assert.equal(
    turns[0].text,
    [
      '[Brok routine “Routine news” is running now (scheduled: At 09:00 AM).]',
      'This run is a fresh session: your earlier chat is not loaded. Rely on your memories, skills and the files in your folder for context, and save anything the next run needs (seen items, progress) there.',
      'If a website turns you away (too many visits, a check for humans, access refused) or you find you are signed out of something you need, do not keep trying: call run_problem once and end the run with one line on what you still managed.',
      'Do news',
    ].join('\n\n'),
  );
  turns[0].onDone(true, 'First');
  run('news', 'schedule', 'Broken', false);
  run('news', 'schedule', '');
  Routines.runNow('news', 'manual', 'Extra words');
  const time = new Date(clock('2026-03-10 09:00')).toLocaleString();
  assert.ok(
    turns[3].text.startsWith(
      '[Brok routine “Routine news” is running now (run on request).]\n\nExtra words\n\n',
    ),
  );
  assert.ok(
    turns[3].text.includes(
      `What your last runs of this routine reported:\n- ${time}: First\n- ${time} (failed): Broken\n\nIf a website`,
    ),
  );
  const words = {
    email: 'triggered by new email',
    webhook: 'triggered by its web link',
    retry: 'a retry, the last run failed',
    caught: 'catching up after a sign in',
  };
  turns[3].onDone(true, 'ok');
  for (const [why, told] of Object.entries(words)) {
    run('news', why, 'ok');
    assert.ok(turns.at(-1).text.includes(`is running now (${told}).]`), why);
  }
});

test('a run that fails is tried again once after five minutes', () => {
  openStage('2026-03-10 08:59', { news: {} });
  goTo('2026-03-10 09:00');
  pass(20_000);
  const failedAt = Date.now();
  turns[0].onDone(false, 'Claude Code exited: 529 Overloaded');
  const { hold, runs, failStreak } = plain(db.routines.news);
  assert.deepEqual(hold, {
    kind: 'error',
    what: 'The AI service was too busy.',
    site: '',
    url: '',
    app: '',
    mail: '',
    tries: [failedAt],
    since: failedAt,
    missed: 0,
    next: failedAt + 5 * MINUTE,
    extra: '',
  });
  assert.equal(runs[0].status, 'failed');
  assert.equal(runs[0].why, 'The AI service was too busy.');
  assert.equal(runs[0].quiet, false);
  assert.deepEqual(failStreak, { since: failedAt, count: 1 });
  assert.equal(db.inbox.length, 0);
  pass(4 * MINUTE);
  assert.equal(turns.length, 1);
  pass(MINUTE + 20_000);
  assert.deepEqual(reasons('news'), ['schedule', 'retry']);
  turns[1].onDone(false, 'fetch failed');
  assert.equal(db.routines.news.hold.next, 0);
  assert.equal(db.routines.news.hold.tries.length, 2);
  assert.equal(db.routines.news.hold.what, 'Brok could not reach the internet.');
  pass(5 * HOUR);
  assert.equal(turns.length, 2);
});

test('an error does not stop the next planned run, and a good run clears it', () => {
  openStage('2026-03-10 09:00', { often: { schedule: '*/2 * * * *' } });
  goTo('2026-03-10 09:02');
  turns[0].onDone(false, 'Oops');
  goTo('2026-03-10 09:04');
  assert.deepEqual(reasons('often'), ['schedule', 'schedule']);
  turns[1].onDone(true, 'Fine');
  assert.equal(db.routines.often.hold, undefined);
  assert.equal(db.routines.often.failStreak, undefined);
});

test('a failed run started by hand is not tried again and never counts', () => {
  openStage('2026-03-10 09:30', { news: {} });
  run('news', 'manual', 'Oops', false);
  assert.equal(db.routines.news.hold.next, 0);
  assert.equal(db.routines.news.hold.what, 'Oops');
  assert.equal(db.routines.news.failStreak, undefined);
  pass(HOUR);
  assert.equal(turns.length, 1);
});

test('three failures over twelve hours pause the routine and tell the user', () => {
  openStage('2026-03-10 07:30', { news: { schedule: '0 */8 * * *' } });
  goTo('2026-03-10 08:00');
  turns.at(-1).onDone(false, 'Oops');
  pass(6 * MINUTE);
  turns.at(-1).onDone(false, 'Oops');
  goTo('2026-03-10 16:00');
  turns.at(-1).onDone(false, 'Oops');
  assert.equal(db.routines.news.isEnabled, true);
  assert.equal(db.routines.news.failStreak.count, 3);
  const told = reports.length;
  goTo('2026-03-11 00:00');
  turns.at(-1).onDone(false, 'Oops');
  const routine = db.routines.news;
  assert.equal(routine.isEnabled, false);
  assert.equal(routine.failStreak, undefined);
  assert.equal(routine.runs.at(-1).status, 'failed');
  assert.equal(reports.length, told);
  const message =
    'Nova paused “Routine news” after it failed 4 times in a row since Tue 08:00. Turn it back on in Routines once it is fixed.';
  assert.equal(notices('nova').at(-1).replace(/,/g, ''), message);
  assert.equal(db.inbox[0].title, 'Paused “Routine news”');
  assert.equal(db.inbox[0].key, 'routine-paused:news');
  assert.equal(db.inbox[0].level, 'attention');
  assert.equal(alerts().at(-1).message, 'It kept failing, so it is paused for now.');
  pass(24 * HOUR);
  assert.deepEqual(reasons('news'), ['schedule', 'retry', 'schedule', 'schedule']);
});

test('a site that blocks is left alone for longer each time', () => {
  openStage('2026-03-10 09:00', { often: { schedule: '*/30 * * * *' } });
  const blocked = () => {
    Mishaps.tell('nova', {
      kind: 'blocked',
      what: 'Reddit turned me away.',
      site: 'Reddit',
      url: 'https://reddit.com/r/all',
    });
    turns.at(-1).onDone(true, 'I could not get in');
  };
  goTo('2026-03-10 09:30');
  const first = Date.now();
  blocked();
  assert.equal(db.routines.often.runs[0].status, 'failed');
  assert.deepEqual(plain(db.routines.often.hold), {
    kind: 'blocked',
    what: 'Reddit turned me away.',
    site: 'Reddit',
    url: 'https://reddit.com/r/all',
    app: '',
    mail: '',
    tries: [first],
    since: first,
    missed: 0,
    next: first + 20 * MINUTE,
    extra: '',
  });
  pass(20 * MINUTE + 20_000);
  assert.deepEqual(reasons('often'), ['schedule', 'retry']);
  const second = Date.now();
  blocked();
  assert.equal(db.routines.often.hold.next, second + 70 * MINUTE);
  goTo('2026-03-10 10:40');
  assert.equal(turns.length, 2);
  assert.equal(db.routines.often.hold.missed, 2);
  pass(21 * MINUTE);
  assert.equal(turns.length, 3);
  const third = Date.now();
  blocked();
  assert.equal(db.routines.often.hold.next, third + 270 * MINUTE);
  assert.equal(db.routines.often.hold.since, first);
  assert.equal(db.routines.often.hold.tries.length, 3);
});

test('a missing page waits for the next planned run', () => {
  openStage('2026-03-10 09:00', { news: {} });
  Routines.runNow('news', 'schedule');
  Mishaps.tell('nova', { kind: 'missing', what: 'The page is gone.' });
  turns[0].onDone(true, 'x');
  assert.equal(db.routines.news.hold.next, 0);
  assert.equal(db.routines.news.hold.kind, 'missing');
});

test('being signed out asks the user once and never pauses the routine', () => {
  openStage('2026-03-10 09:00', { news: {} });
  for (let count = 0; count < 5; count++) {
    Routines.runNow('news', 'schedule');
    Mishaps.tell('nova', { kind: 'signin', what: 'You are signed out of X.', site: 'X' });
    turns.at(-1).onDone(true, 'x');
    pass(4 * HOUR);
  }
  const { hold, isEnabled, failStreak } = db.routines.news;
  assert.equal(isEnabled, true);
  assert.equal(failStreak, undefined);
  assert.equal(hold.tries.length, 5);
  assert.equal(hold.next, hold.tries[4] + 24 * HOUR);
  assert.equal(db.inbox.length, 1);
  assert.equal(db.inbox[0].title, 'Sign in to X');
  assert.equal(
    db.inbox[0].message,
    'Nova could not finish “Routine news”: You are signed out of X. Open Routines to sign in, then it carries on.',
  );
  assert.equal(alerts().length, 1);
  assert.equal(alerts()[0].message, '“Routine news” waits until you do.');
});

test('an app that signed the Bot out is not asked for here, the app does that itself', () => {
  openStage('2026-03-10 09:00', { news: {} });
  Routines.runNow('news', 'schedule');
  Mishaps.tell('nova', { kind: 'signin', what: 'Notion has signed you out.', site: 'Notion', app: 'notion' });
  Mishaps.tell('nova', { kind: 'error', what: 'Something else.' });
  turns[0].onDone(true, 'x');
  assert.equal(db.routines.news.hold.app, 'notion');
  assert.equal(db.inbox.length, 0);
  assert.equal(alerts().length, 0);
});

test('a routine removed while it ran leaves nothing behind', () => {
  openStage('2026-03-10 09:00', { news: {} });
  Routines.runNow('news', 'schedule');
  Routines.remove('news');
  turns[0].onDone(true, 'Done');
  assert.deepEqual(db.routines, {});
  assert.deepEqual(db.inbox, []);
  assert.deepEqual(reports, []);
});

test('reaching the plan limit during a run is not held against the routine', () => {
  openStage('2026-03-10 09:00', { news: {} });
  Routines.runNow('news', 'schedule');
  db.accountLimits = { default: { at: Date.now() } };
  turns[0].onDone(false, 'You have hit your limit');
  const { hold, runs, failStreak } = db.routines.news;
  assert.equal(hold, undefined);
  assert.equal(failStreak, undefined);
  assert.equal(runs[0].status, 'failed');
  assert.equal(runs[0].why, undefined);
});
