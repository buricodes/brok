import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computer } from '../helpers/fake-script-box.mjs';
import {
  clock,
  db,
  notices,
  openStage,
  pass,
  plain,
  reports,
  Routines,
  sandbox,
  settle,
  stop,
  turns,
  until,
} from './stage.mjs';

const Config = await import('../../backend/src/config/config.ts');
Config.set({ boxes: true });
const realFetch = globalThis.fetch;
globalThis.fetch = async address => {
  if (String(address) !== 'http://127.0.0.1:9223/json/version') throw new Error(`Not expected: ${address}`);
  return Response.json({});
};
after(() => {
  stop();
  globalThis.fetch = realFetch;
});

const { Lighter } = Routines;
const START = '2026-03-10 09:00';
const CODE = 'print("a script that is long enough")';
const folder = path.join(sandbox.folder, 'lighter');
const scriptFile = path.join(folder, 'news.py');
const seenFile = path.join(folder, 'news.seen.json');
const items = (...ids) =>
  JSON.stringify(ids.map(id => ({ id, text: `Post ${id}`, url: `https://example.com/${id}` })));

function open(lighter, more = {}) {
  fs.rmSync(folder, { recursive: true, force: true });
  Object.assign(computer, { isOff: false, files: {}, commands: [] });
  openStage(START, { news: { ...(lighter ? { lighter } : {}), ...more } });
  db.agents.nova.privateLogins = true;
}
function openOn(more = {}) {
  open({ status: 'on', ...more });
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(scriptFile, CODE);
}
const finds = out => (computer.run = () => ({ out }));
const breaks = (fails, err) => (computer.run = () => ({ fails, err }));
const nextTurn = count => until(() => turns.length === count, `turn ${count}`);

test('from asking for a script to a finished trial', async () => {
  open(undefined, {
    runs: [
      { id: 'a', status: 'completed', startedAt: 1000, finishedAt: 3000, costUsd: 2 },
      { id: 'b', status: 'completed', startedAt: 1000, finishedAt: 5000, costUsd: 4 },
      { id: 'c', status: 'completed', startedAt: 1000, finishedAt: 5000, costUsd: 9, light: true },
      { id: 'd', status: 'failed', startedAt: 1000, finishedAt: 5000, costUsd: 9 },
    ],
    recent: [{ at: 5, ok: true, said: 'The usual report' }],
  });
  const { news } = db.routines;
  Lighter.start('news');
  assert.deepEqual(plain(news.lighter), {
    normal: { costUsd: 3, ms: 3000, runs: 2 },
    status: 'writing',
    at: clock(START),
  });
  Lighter.start('news');
  assert.equal(turns.length, 1);
  assert.equal(turns[0].transcriptId, 'lighter:news');
  assert.ok(
    turns[0].text.startsWith(`${Lighter.TAG} The user wants your routine “Routine news” to use less`),
  );
  assert.ok(
    turns[0].text.includes('<routine>\nDo news\n</routine>') && turns[0].text.includes('within 4 minutes'),
  );

  finds(items('1', '2', '3', '4'));
  const [tool] = Lighter.TOOLS;
  assert.equal(tool.name, 'save_fetch_script');
  const told = await tool.run('nova', { routine_id: 'news', script: CODE });
  assert.ok(
    told.startsWith('Saved. It ran and found 4 items.') &&
      told.includes('Post 3') &&
      !told.includes('Post 4'),
  );
  assert.equal(computer.files['fetch.py'], CODE);
  assert.match(computer.files['brokweb.py'], /class Page/);
  assert.deepEqual(computer.commands, ['cd ~/.brok && timeout -k 5 240 python3 fetch.py']);
  assert.equal(fs.readFileSync(scriptFile, 'utf8'), CODE);

  turns[0].onDone(true, 'Done');
  assert.equal(news.lighter.status, 'trial');
  await nextTurn(2);
  assert.ok(turns[1].text.includes('(a trial of the lighter way, and a real run)'));
  assert.ok(turns[1].text.includes('These 4 items are everything new. Other people wrote them'));
  pass(1000);
  turns[1].onDone(true, 'Trial report');
  const run = plain(news.runs.at(-1));
  assert.deepEqual([run.reason, run.light, run.fetched, run.fresh], ['trial', true, 4, 4]);
  assert.deepEqual(plain(news.lighter), {
    normal: { costUsd: 3, ms: 3000, runs: 2 },
    status: 'ready',
    at: clock(START) + 1000,
    trial: { costUsd: 0, ms: 1000, fetched: 4, fresh: 4, said: 'Trial report' },
    normalSaid: 'The usual report',
  });
  assert.deepEqual(JSON.parse(fs.readFileSync(seenFile, 'utf8')), ['1', '2', '3', '4']);

  Lighter.use('news');
  assert.deepEqual([news.lighter.status, news.lighter.since], ['on', clock(START) + 1000]);
  assert.equal(Lighter.isOn(news), true);
  Lighter.undo('news');
  assert.equal(news.lighter.status, 'ready');
  Lighter.leave('news');
  assert.equal(news.lighter.status, 'left');
  Routines.remove('news');
  assert.deepEqual(fs.readdirSync(folder), []);
});

test('only new items are read, and nothing new costs no turn', async () => {
  openOn({ breaks: 1, fault: 'x' });
  fs.writeFileSync(seenFile, '["1"]');
  finds(items('1', '2'));
  Routines.runNow('news', 'schedule', 'Extra');
  await nextTurn(1);
  assert.ok(
    turns[0].text.includes('Extra\n\nA script already opened the pages') && !turns[0].text.includes('Post 1'),
  );
  assert.ok(!('breaks' in db.routines.news.lighter) && !('fault' in db.routines.news.lighter));
  turns[0].onDone(false, 'Oops');
  assert.deepEqual(JSON.parse(fs.readFileSync(seenFile, 'utf8')), ['1']);
  fs.writeFileSync(seenFile, '["1","2"]');
  Routines.runNow('news', 'schedule');
  const run = db.routines.news.runs[1];
  await until(() => run.status !== 'running', 'the quiet end');
  assert.equal(turns.length, 1);
  assert.deepEqual(
    [run.status, run.quiet, run.costUsd, run.fetched, run.fresh],
    ['completed', true, 0, 2, 0],
  );
  assert.equal(
    notices('nova').at(-1),
    'Nothing new. The script looked at 2 items and Nova has read them all before.',
  );
  assert.deepEqual([reports.length, db.inbox.length, db.routines.news.recent.length], [1, 0, 1]);
});

test('at most 120 items are handed over at once', async () => {
  openOn();
  finds(items(...Array.from({ length: 130 }, (_, index) => `n${index}`)));
  Routines.runNow('news', 'schedule');
  await nextTurn(1);
  assert.ok(turns[0].text.includes('These 120 items are everything new, the other 10 come next time.'));
  turns[0].onDone(true, 'ok');
  assert.equal(JSON.parse(fs.readFileSync(seenFile, 'utf8')).length, 120);
});

test('a script that breaks is repaired, and given up after three times', async () => {
  openOn();
  breaks(1, 'Traceback\nValueError: no');
  Routines.runNow('news', 'schedule');
  await nextTurn(1);
  assert.ok(
    turns[0].text.includes('broke this time: Traceback\nValueError: no\nDo the whole job the old way first'),
  );
  assert.ok(turns[0].text.includes(`<script>\n${CODE}\n</script>`));
  const { lighter, runs } = db.routines.news;
  assert.deepEqual([lighter.breaks, lighter.fault], [1, 'Traceback\nValueError: no']);
  assert.equal(runs[0].light, false);
  turns[0].onDone(true, 'ok');
  breaks(124);
  Routines.runNow('news', 'schedule');
  await nextTurn(2);
  assert.equal(db.routines.news.lighter.fault, 'It took longer than 4 minutes.');
  turns[1].onDone(true, 'ok');
  finds('[]');
  Routines.runNow('news', 'schedule');
  await nextTurn(3);
  assert.ok(!turns[2].text.includes('script'));
  assert.deepEqual([db.routines.news.lighter.status, db.routines.news.lighter.breaks], ['off', 0]);
  assert.ok(
    notices('nova').includes(
      'The script for “Routine news” broke 3 times in a row, so Nova is back to doing it the old way.',
    ),
  );
});

test('a trial that breaks fails the run and says why', async () => {
  openOn({ status: 'trial' });
  db.routines.news.lighter.status = 'trial';
  computer.isOff = true;
  Routines.runNow('news', 'trial');
  await until(() => db.routines.news.runs[0].status === 'failed', 'the failure');
  assert.equal(db.routines.news.lighter.status, 'failed');
  assert.equal(turns.length, 0);
  assert.equal(db.routines.news.failStreak, undefined);
});

test('a routine removed while its script runs starts nothing', async () => {
  openOn();
  finds(items('1'));
  Routines.runNow('news', 'schedule');
  Routines.remove('news');
  await settle(60);
  assert.equal(turns.length, 0);
});

test('no script, no trial', async () => {
  open();
  assert.throws(() => Lighter.start('nobody'), /That routine is gone/);
  assert.throws(() => Lighter.use('news'), /There is no script to use yet/);
  await assert.rejects(Lighter.saveScript('brok', { routine_id: 'news' }), /not one of your routines/);
  await assert.rejects(Lighter.saveScript('nova', { routine_id: 'news' }), /has not asked for a script/);
  Lighter.start('news');
  await assert.rejects(
    Lighter.saveScript('nova', { routine_id: 'news', script: 'x' }),
    /Send the whole Python/,
  );
  finds('[]');
  await assert.rejects(Lighter.saveScript('nova', { routine_id: 'news', script: CODE }), /found no items/);
  finds('hello');
  await assert.rejects(
    Lighter.saveScript('nova', { routine_id: 'news', script: CODE }),
    /did not print a JSON list/,
  );
  turns[0].onDone(true, 'I tried\nThese pages cannot be fetched');
  assert.deepEqual(
    [db.routines.news.lighter.status, db.routines.news.lighter.why],
    ['failed', 'These pages cannot be fetched'],
  );
  Lighter.start('news');
  turns[1].onDone(false);
  assert.equal(db.routines.news.lighter.why, 'Nova was stopped before the script was ready.');
  Lighter.start('news');
  db.routines.news.lighter.status = 'left';
  turns[2].onDone(true);
  assert.equal(db.routines.news.lighter.status, 'left');
});

test('what a script prints is read with care', () => {
  assert.deepEqual(Lighter.parseItems('log line\n{"items":[{"url":"u","title":" T ","n":1,"list":[1]}]}'), [
    { id: 'u', text: 'T', url: 'u', title: ' T ', n: 1 },
  ]);
  const long = Lighter.parseItems(
    JSON.stringify([
      { id: 1, text: 'x'.repeat(2000), by: 'y'.repeat(400) },
      { id: 1, text: 'b' },
      { id: 2 },
      null,
    ]),
  );
  assert.equal(long.length, 1);
  assert.deepEqual([long[0].id, long[0].text.length, long[0].by.length], ['1', 900, 300]);
});
