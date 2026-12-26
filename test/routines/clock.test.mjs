import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import {
  clock,
  db,
  goTo,
  HOUR,
  MINUTE,
  notices,
  openStage,
  pass,
  plain,
  Routines,
  sleepUntil,
  stop,
  turns,
} from './stage.mjs';

after(stop);
const reasons = id => db.routines[id].runs.map(run => run.reason);
const finish = (said = 'Found two things', ok = true) => turns.at(-1).onDone(ok, said);

test('a time in the schedule starts one run at the next look, and the next day another', () => {
  openStage('2026-03-10 08:59', { news: {} });
  pass(MINUTE - 1000);
  assert.equal(turns.length, 0);
  pass(20_000);
  assert.equal(turns.length, 1);
  const routine = db.routines.news;
  assert.equal(routine.lastCheck, clock('2026-03-10 09:00'));
  assert.deepEqual(
    plain(routine.runs).map(({ id, ...run }) => run),
    [{ startedAt: clock('2026-03-10 09:00'), reason: 'schedule', status: 'running' }],
  );
  assert.match(routine.runs[0].id, /^run_/);
  assert.deepEqual(notices('nova'), ['Running routine “Routine news”']);
  assert.equal(turns[0].agentId, 'nova');
  assert.equal(turns[0].transcriptId, undefined);
  finish();
  goTo('2026-03-11 08:59');
  assert.equal(turns.length, 1);
  goTo('2026-03-11 09:01');
  assert.equal(turns.length, 2);
});

test('a routine without a last look starts counting from now', () => {
  openStage('2026-03-10 09:30', { news: {}, old: { lastCheck: clock('2026-03-10 08:30') } });
  assert.equal(db.routines.news.lastCheck, clock('2026-03-10 09:30'));
  assert.deepEqual(reasons('news'), []);
  assert.deepEqual(reasons('old'), ['schedule']);
});

test('runs missed during sleep are caught up with one run', () => {
  openStage('2026-03-10 08:00', { often: { schedule: '*/10 * * * *' }, daily: {} });
  sleepUntil('2026-03-13 07:55');
  assert.deepEqual(reasons('often'), ['schedule']);
  assert.deepEqual(reasons('daily'), ['schedule']);
  assert.equal(db.routines.often.lastCheck, clock('2026-03-13 07:55'));
  turns.forEach(turn => turn.onDone(true, 'done'));
  goTo('2026-03-13 08:01');
  assert.deepEqual(reasons('often'), ['schedule', 'schedule']);
  assert.deepEqual(reasons('daily'), ['schedule']);
});

test('nothing starts for a paused routine, a Bot that is gone or a broken schedule', () => {
  openStage('2026-03-10 08:59', {
    off: { isEnabled: false },
    orphan: { agentId: 'gone' },
    broken: { schedule: 'nonsense' },
    morning: { schedule: '@morning' },
    link: { schedule: '@webhook' },
    mail: { schedule: '@email' },
  });
  pass(3 * HOUR);
  assert.equal(turns.length, 0);
  assert.equal(db.routines.broken.lastCheck, clock('2026-03-10 08:59'));
});

test('a run is left out while the last one still goes, for at most six hours', () => {
  openStage('2026-03-10 09:00', { often: { schedule: '0 * * * *' } });
  goTo('2026-03-10 10:00');
  assert.equal(turns.length, 1);
  goTo('2026-03-10 15:30');
  assert.equal(turns.length, 1);
  assert.equal(db.routines.often.lastCheck, clock('2026-03-10 15:00'));
  goTo('2026-03-10 16:00');
  assert.equal(turns.length, 2);
  assert.deepEqual(
    db.routines.often.runs.map(run => run.status),
    ['running', 'running'],
  );
});

test('starting by hand never waits for a run that still goes', () => {
  openStage('2026-03-10 09:00', { news: {} });
  assert.equal(Routines.runNow('news'), undefined);
  assert.equal(Routines.runNow('news', 'schedule'), 'busy');
  assert.equal(Routines.runNow('news'), undefined);
  assert.deepEqual(reasons('news'), ['manual', 'manual']);
  assert.equal(Routines.runNow('nobody'), undefined);
  assert.equal(turns.length, 2);
});

test('runs that were cut off by a restart are marked as failed', () => {
  openStage('2026-03-10 10:00', {
    news: {
      runs: [
        { id: 'run_1', startedAt: 1, reason: 'schedule', status: 'completed', finishedAt: 2 },
        { id: 'run_2', startedAt: 3, reason: 'schedule', status: 'running' },
      ],
    },
  });
  assert.deepEqual(plain(db.routines.news.runs), [
    { id: 'run_1', startedAt: 1, reason: 'schedule', status: 'completed', finishedAt: 2 },
    {
      id: 'run_2',
      startedAt: 3,
      reason: 'schedule',
      status: 'failed',
      finishedAt: clock('2026-03-10 10:00'),
      why: 'Brok was closed or restarted while it ran.',
    },
  ]);
  assert.equal(db.routines.news.hold, undefined);
});

test('a routine for one moment runs once and switches itself off', () => {
  openStage('2026-03-10 08:00', {
    once: { schedule: '@once 2026-03-10T09:00' },
    late: { schedule: '@once 2026-03-09T09:00' },
    over: { schedule: '@once 2026-03-09T09:00', onceDone: true },
  });
  assert.deepEqual(reasons('late'), ['schedule']);
  assert.deepEqual(reasons('over'), []);
  assert.deepEqual(reasons('once'), []);
  assert.equal(db.routines.once.onceDone, undefined);
  goTo('2026-03-10 09:00');
  pass(20_000);
  assert.deepEqual(reasons('once'), ['schedule']);
  assert.equal(db.routines.once.onceDone, true);
  assert.equal(db.routines.once.isEnabled, false);
  finish('Sorry', false);
  pass(5 * MINUTE + 20_000);
  assert.deepEqual(reasons('once'), ['schedule', 'retry']);
  finish('Sorry', false);
  pass(3 * HOUR);
  assert.deepEqual(reasons('once'), ['schedule', 'retry']);
});

test('a single moment is not lost while the Bot is paused', () => {
  openStage('2026-03-10 08:59', { once: { schedule: '@once 2026-03-10T09:00' } });
  db.control = { pausedAll: false, paused: { nova: 1 }, caps: {}, botCaps: {} };
  pass(2 * MINUTE);
  assert.deepEqual([reasons('once'), db.routines.once.isEnabled], [[], true]);
  db.control = undefined;
  pass(20_000);
  assert.deepEqual(reasons('once'), ['schedule']);
});

test('a reminder comes by itself, also while the Bot is paused', () => {
  openStage('2026-03-10 08:59', { once: { schedule: '@once 2026-03-10T09:00', reminder: 'Take a jacket' } });
  db.control = { pausedAll: false, paused: { nova: 1 }, caps: {}, botCaps: {} };
  pass(2 * MINUTE);
  db.control = undefined;
  assert.equal(turns.length, 0);
  assert.equal(db.routines.once.onceDone, true);
  assert.equal(db.inbox[0].message, 'Take a jacket');
  assert.equal(reasons('once').length, 1);
});

test('a morning routine runs at the first wake after four, once a day', () => {
  openStage('2026-03-10 03:59', { morning: { schedule: '@morning' }, daily: {} });
  assert.equal(Routines.wake(), 0);
  goTo('2026-03-10 04:00');
  assert.equal(Routines.wake(), 1);
  assert.equal(db.routines.morning.lastMorning, 'Tue Mar 10 2026');
  finish();
  assert.equal(Routines.wake(), 0);
  goTo('2026-03-10 08:00');
  assert.equal(Routines.wake(), 0);
  sleepUntil('2026-03-13 11:00');
  assert.equal(Routines.wake(), 1);
  assert.deepEqual(reasons('morning'), ['schedule', 'schedule']);
});

test('a morning routine that waits is counted as missed, not run', () => {
  openStage('2026-03-10 07:00', {
    morning: {
      schedule: '@morning',
      hold: { kind: 'blocked', tries: [1], since: 1, missed: 0, next: clock('2026-03-10 12:00') },
    },
  });
  assert.equal(Routines.wake(), 0);
  assert.equal(db.routines.morning.hold.missed, 1);
  assert.equal(db.routines.morning.lastMorning, 'Tue Mar 10 2026');
  goTo('2026-03-10 12:00');
  pass(20_000);
  assert.deepEqual(reasons('morning'), ['retry']);
});

test('a Bot that is paused, over its limit or out of its plan is skipped without a trace', () => {
  const start = { news: {} };
  const skipped = () => {
    goTo('2026-03-10 09:30');
    assert.deepEqual(reasons('news'), []);
    assert.equal(db.routines.news.lastCheck, clock('2026-03-10 09:00'));
    assert.equal(db.routines.news.hold, undefined);
    assert.deepEqual(notices('nova'), []);
    assert.equal(Routines.runNow('news', 'webhook'), 'skipped');
    assert.throws(() => Routines.holdMove('missing', 'now'), /not there any more/);
  };
  openStage('2026-03-10 08:00', start);
  db.control = { pausedAll: false, paused: { nova: 1 }, caps: {}, botCaps: {} };
  skipped();
  openStage('2026-03-10 08:00', start);
  db.control = { pausedAll: false, paused: {}, caps: {}, botCaps: { nova: { day: 1, month: 0 } } };
  db.usage = [{ at: clock('2026-03-10 07:00'), agentId: 'nova', source: 'user', costUsd: 2 }];
  skipped();
  openStage('2026-03-10 08:00', start);
  db.accountLimits = { default: { at: clock('2026-03-10 08:59') } };
  skipped();
  goTo('2026-03-11 09:01');
  assert.deepEqual(reasons('news'), ['schedule']);
});

test('starting by hand works while the Bot is paused', () => {
  openStage('2026-03-10 08:00', { news: {} });
  db.control = { pausedAll: true, paused: {}, caps: {}, botCaps: {} };
  Routines.runNow('news');
  assert.deepEqual(reasons('news'), ['manual']);
  finish(undefined, false);
  assert.equal(db.routines.news.runs[0].status, 'failed');
  assert.equal(db.routines.news.runs[0].why, undefined);
  assert.equal(db.routines.news.hold, undefined);
});
