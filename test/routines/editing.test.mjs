import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { clock, db, DAY, MINUTE, openStage, pass, plain, Routines, stop } from './stage.mjs';

after(stop);
const START = '2026-03-10 08:00';
const SOON = clock(START) + 1000;
const NEW = { name: 'News', prompt: 'Read it', schedule: '0 9 * * *' };
const { Conditions } = Routines;

test('a new routine is stored on, with its schedule in words', () => {
  openStage(START);
  const { id, ...rest } = plain(Routines.create('nova', NEW));
  assert.match(id, /^rt_/);
  assert.deepEqual(rest, {
    agentId: 'nova',
    ...NEW,
    triggerDescription: 'At 09:00 AM',
    isEnabled: true,
    createdAt: clock(START),
    lastCheck: clock(START),
    runs: [],
  });
  assert.deepEqual(Object.keys(plain(db.routines[id])), [
    'id',
    'agentId',
    'name',
    'prompt',
    'schedule',
    'triggerDescription',
    'isEnabled',
    'createdAt',
    'lastCheck',
    'runs',
  ]);
  const mail = plain(
    Routines.create('nova', { ...NEW, schedule: '@email', description: 'Mail', when: { from: 'ann' } }),
  );
  assert.equal(mail.triggerDescription, 'Mail');
  assert.equal(mail.lastMailAt, clock(START));
  assert.deepEqual(mail.when, { from: ['ann'] });
  assert.equal(Routines.forAgent('nova').length, 2);
  assert.equal(Routines.forAgent('brok').length, 0);
});

test('a reminder says the new words after a change', () => {
  openStage(START, { late: { schedule: '@once 2026-03-10T09:00', reminder: 'Leave at 5' } });
  Routines.update('late', { prompt: 'Leave at 6' });
  assert.equal(db.routines.late.reminder, 'Leave at 6');
});

test('a schedule or condition that cannot work is refused', () => {
  openStage(START, { news: {}, link: { schedule: '@webhook' } });
  assert.throws(() => Routines.create('nova', { ...NEW, schedule: 'daily' }), /Invalid schedule: daily/);
  assert.throws(() => Routines.update('news', { schedule: 'daily' }), /Invalid schedule: daily/);
  assert.throws(() => Routines.update('nobody', {}), /No such routine/);
  assert.throws(
    () => Routines.update('news', { when: { file: true } }),
    /Only a routine that starts by email or web link can have a condition/,
  );
  assert.throws(
    () => Routines.update('link', { when: { from: 'ann' } }),
    /A web link routine can only look for words in what was sent/,
  );
  Routines.update('link', { when: { from: 'ann', about: 'deploy' } });
  assert.deepEqual(db.routines.link.when, { about: ['deploy'] });
  Routines.update('link', { when: {} });
  assert.ok(!('when' in db.routines.link));
});

test('changing a routine only touches what was given', () => {
  openStage(START, { news: { lastCheck: 5, hold: { kind: 'error' }, isEnabled: true } });
  const routine = Routines.update('news', { name: 'New name', prompt: undefined, isEnabled: true });
  assert.equal(routine.name, 'New name');
  assert.equal(routine.prompt, 'Do news');
  assert.ok(routine.hold);
  Routines.update('news', { isEnabled: false });
  assert.ok(!routine.hold);
  pass(1000);
  const before = routine.lastCheck;
  Routines.update('news', { isEnabled: true });
  assert.equal(routine.lastCheck, clock(START) + 1000);
  assert.notEqual(routine.lastCheck, before);
  Routines.update('news', { schedule: '0 10 * * *' });
  assert.equal(routine.triggerDescription, 'At 10:00 AM');
  Routines.update('news', { schedule: '0 11 * * *', description: 'Before lunch' });
  assert.equal(routine.description, 'Before lunch');
  assert.equal(routine.triggerDescription, 'At 10:00 AM');
  Routines.update('news', { schedule: '@email', when: { about: 'x' } });
  assert.equal(routine.lastMailAt, clock(START) + 1000);
  Routines.update('news', { schedule: '@once 2026-04-01T09:00' });
  assert.ok(!('when' in routine));
  routine.onceDone = true;
  Routines.update('news', { schedule: '@once 2026-05-01T09:00' });
  assert.ok(!('onceDone' in routine));
  Routines.update('news', { schedule: '@webhook' });
  const hash = routine.hookHash;
  assert.ok(hash);
  Routines.update('news', { schedule: '0 9 * * *' });
  Routines.update('news', { schedule: '@webhook' });
  assert.equal(routine.hookHash, hash);
});

test('what the window and the Bots are shown', () => {
  openStage(START, {
    news: { runs: Array.from({ length: 25 }, (_, id) => ({ id, status: 'completed', startedAt: id })) },
    link: {
      schedule: '@webhook',
      isEnabled: false,
      triggerDescription: 'Link',
      when: { about: ['x'] },
      hold: { what: 'Broken' },
      calls: [{ at: 1, text: 'x y' }],
    },
  });
  const news = Routines.record(db.routines.news);
  assert.equal(news.runs.length, 20);
  assert.deepEqual(plain({ ...news, runs: [] }), {
    id: 'news',
    name: 'Routine news',
    prompt: 'Do news',
    trigger: { type: 'cron', schedule: '0 9 * * *' },
    schedule: '0 9 * * *',
    triggerDescription: 'At 09:00 AM',
    isEnabled: true,
    createdAt: clock(START) - DAY,
    filePath: '',
    runs: [],
    nextRunAt: clock('2026-03-10 09:00'),
    agentId: 'nova',
  });
  const link = Routines.record(db.routines.link);
  assert.deepEqual(plain(link), {
    id: 'link',
    name: 'Routine link',
    prompt: 'Do link',
    webhookUrl: 'http://127.0.0.1:9661/hooks/link',
    trigger: { type: 'manual' },
    schedule: '@webhook',
    only_when: { about: ['x'] },
    lastProblem: 'Broken',
    triggerDescription: 'Link',
    isEnabled: false,
    createdAt: clock(START) - DAY,
    filePath: '',
    runs: [],
    agentId: 'nova',
  });
  assert.deepEqual(Routines.wire(db.routines.link), {
    automationId: 'link',
    recordJson: JSON.stringify(link),
    viewerPermissions: { allowedActions: [1, 2, 3, 4] },
  });
  const { recordJson, ...wire } = Routines.routineWire(db.routines.news);
  assert.deepEqual(JSON.parse(recordJson), plain(news));
  assert.deepEqual(wire, {
    automationId: 'news',
    routineId: 'news',
    name: 'Routine news',
    triggerDescription: 'At 09:00 AM',
    schedule: '0 9 * * *',
    isEnabled: true,
    nextRunAtMs: BigInt(clock('2026-03-10 09:00')),
    createdAtMs: BigInt(clock(START) - DAY),
    runAsIsViewer: true,
    viewerPermissions: { allowedActions: [1, 2, 3, 4] },
  });
  assert.equal(Routines.routineWire(db.routines.link).nextRunAtMs, 0n);
});

test('the page of one routine', () => {
  openStage(START, {
    news: {
      runs: Array.from({ length: 12 }, (_, id) => ({
        id: `run_${id}`,
        status: 'failed',
        reason: id === 11 ? 'caught' : 'schedule',
        startedAt: id,
        ...(id === 11 ? { finishedAt: 20, why: 'Oops' } : {}),
      })),
      hold: {
        kind: 'blocked',
        what: 'Turned away.',
        site: 'X',
        url: 'u',
        app: '',
        mail: '',
        tries: [1],
        since: 1,
        missed: 2,
        next: SOON,
        extra: 'secret words',
      },
    },
    link: {
      schedule: '@webhook',
      when: { about: ['x', 'y', 'z'] },
      passed: 3,
      calls: [{ at: 1, text: 'x y' }],
    },
    mail: { schedule: '@email sam@example.com', isEnabled: false },
  });
  const news = Routines.look(db.routines.news);
  assert.equal(news.runs.length, 10);
  assert.deepEqual(news.runs.at(-1), { s: 'failed', at: 11, end: 20, why: 'Oops', c: true });
  assert.deepEqual(news.runs[0], { s: 'failed', at: 2, end: 0, why: '', c: false });
  assert.equal(news.next, clock('2026-03-10 09:00'));
  assert.deepEqual(news.hold, {
    kind: 'blocked',
    what: 'Turned away.',
    site: 'X',
    url: 'u',
    app: '',
    mail: '',
    tries: [1],
    since: 1,
    next: SOON,
    skip: false,
    missed: 2,
    ahead: [SOON, SOON + 70 * MINUTE],
  });
  assert.deepEqual(plain(Routines.look(db.routines.link)), {
    id: 'link',
    runs: [],
    prompt: 'Do link',
    when: { about: ['x', 'y', 'z'] },
    only: 'about “x”, “y” or “z”',
    passed: 3,
    on: 'link',
    inbox: '',
    next: 0,
    calls: [{ at: 1, text: 'x y', hit: true }],
    hold: null,
  });
  const mail = Routines.look(db.routines.mail);
  assert.deepEqual([mail.on, mail.inbox, mail.next, mail.when], ['email', 'sam@example.com', 0, null]);
});

test('conditions are cleaned, matched and told in words', () => {
  const { addressOf, call, clean, mail, say } = Conditions;
  assert.equal(clean(null), null);
  assert.equal(clean({}), null);
  assert.deepEqual(clean('{"from":"ann@example.com, bob","known":1,"file":true,"about":["a\\nb"]}'), {
    known: true,
    from: ['ann@example.com', 'bob'],
    about: ['a', 'b'],
    file: true,
  });
  assert.equal(clean({ from: Array.from({ length: 20 }, String) }).from.length, 12);
  assert.throws(() => clean('{'));
  assert.equal(addressOf('Ann <Ann@Example.com>'), 'ann@example.com');

  const letter = { from: 'Ann Lee <ann@shop.example.com>', subject: 'Invoice 12', snippet: 'pay soon' };
  const fits = (when, more = {}, known) => mail(clean(when), { ...letter, ...more }, known);
  assert.ok(mail(null, letter));
  assert.ok(fits({ from: 'ann@shop.example.com' }) && !fits({ from: 'shop@example.com' }));
  assert.ok(
    fits({ from: 'example.com' }) && fits({ from: '@shop.example.com' }) && !fits({ from: 'ample.com' }),
  );
  assert.ok(fits({ from: 'ann lee' }) && !fits({ from: 'nn' }));
  assert.ok(fits({ about: 'invoice' }) && fits({ about: ['x', 'pay'] }) && !fits({ about: 'voice' }));
  assert.ok(
    fits({ file: true }) && fits({ file: true }, { file: true }) && !fits({ file: true }, { file: false }),
  );
  assert.ok(fits({ known: true }) && fits({ known: true }, {}, new Set(['ann@shop.example.com'])));
  assert.ok(!fits({ known: true }, {}, new Set()));
  assert.ok(call(null, 'x') && call({ file: true }, 'x') && !call({ about: ['y'] }, 'x'));

  assert.equal(say(null), '');
  assert.equal(say({ known: true }), 'from someone you have written to');
  assert.equal(
    say({ from: ['a', 'b'], known: true, file: true, about: ['c'] }),
    'from a or b, with a file, about “c”',
  );
});
