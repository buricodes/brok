import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { db, openStage, Routines, sandbox, stop } from './stage.mjs';

after(stop);
const { OPS } = Routines;
const START = '2026-03-10 09:00';
const answerFile = path.join(sandbox.folder, 'answer.json');
const thinker = path.join(sandbox.folder, 'thinker.sh');
fs.writeFileSync(thinker, `#!/bin/sh\ncat "${answerFile}"\n`, { mode: 0o755 });
process.env.BROK_CLAUDE = thinker;
const Config = await import('../../backend/src/config/config.ts');
Config.set({ agentMode: 'claude' });
const account = address => ({ address, provider: 'iCloud', route: 'mail', mailId: 'm1' });

test('the actions the window uses', () => {
  assert.deepEqual(Object.keys(OPS), [
    'routine-hold',
    'routine-try',
    'routine-when',
    'routine-words',
    'routine-make',
    'routine-remove',
  ]);
  openStage(START, { news: {}, mail: { schedule: '@email' } });
  for (const name of ['routine-hold', 'routine-when', 'routine-remove'])
    assert.throws(() => OPS[name]({ id: 'nobody' }), /That routine is not there any more/);
  assert.equal(OPS['routine-hold']({ id: 'news' }).id, 'news');
  assert.deepEqual(OPS['routine-when']({ id: 'mail', when: { about: 'x' } }).when, { about: ['x'] });
  assert.equal(OPS['routine-when']({ id: 'mail' }).when, null);
  assert.deepEqual(OPS['routine-remove']({ id: 'news' }), { ok: true });
  assert.deepEqual(Object.keys(db.routines), ['mail']);
});

test('a condition can be tried on recent email', async () => {
  openStage(START);
  assert.deepEqual(await OPS['routine-try']({ when: 'x' }), {
    accounts: [],
    list: [],
    when: null,
    knows: false,
  });
  stop();
  db.emailAccounts = [account('sam@example.com')];
  const tried = await OPS['routine-try']({ when: { known: true }, account: 'other@example.com' });
  const read = Date.parse('2026-03-10T08:00:00Z');
  assert.deepEqual(tried, {
    accounts: ['sam@example.com'],
    when: { known: true },
    knows: true,
    list: [
      { id: '1', from: 'Ann <ann@example.com>', subject: 'Invoice', at: read, file: true, hit: true },
      { id: '2', from: 'Bob <bob@example.com>', subject: 'Hi', at: read, file: false, hit: false },
    ],
  });
});

test('words become a condition', async () => {
  openStage(START);
  stop();
  await assert.rejects(OPS['routine-words']({ text: ' ' }), /Say when it should start/);
  fs.writeFileSync(answerFile, 'Sure: {"ok":true,"about":["invoice"],"does":" saves  it ","bot":"Nova"}');
  assert.deepEqual(await OPS['routine-words']({ text: 'an invoice' }), {
    when: { about: ['invoice'] },
    does: 'saves it',
    bot: 'nova',
  });
  fs.writeFileSync(answerFile, '{"ok":false}');
  await assert.rejects(
    OPS['routine-words']({ text: 'the moon' }),
    /does not sound like something that starts/,
  );
  fs.writeFileSync(answerFile, 'nothing');
  await assert.rejects(OPS['routine-words']({ text: 'the moon' }), /could not read that just now/);
});

test('an email routine is made from what was picked', () => {
  openStage(START);
  db.emailAccounts = [account('sam@example.com')];
  const make = given => db.routines[OPS['routine-make']({ agentId: 'nova', does: 'saves  it', ...given }).id];
  const first = make({ account: 'sam@example.com', when: { about: ['invoice'], from: ['ann'] } });
  assert.deepEqual(
    [first.name, first.schedule, first.when],
    ['Emails about invoice', '@email sam@example.com', { from: ['ann'], about: ['invoice'] }],
  );
  assert.equal(
    first.prompt,
    'For each new email listed above, do this. The user described it as: Nova saves it.\nOpen the email with open_email when you need all of it. If you write a reply, use draft_email so the user can check it, never send anything yourself. Tell the user the result with notify_user in one or two plain sentences.',
  );
  assert.equal(make({ when: { from: 'ann' } }).name, 'Emails from ann');
  assert.equal(make({ when: { file: true } }).name, 'Emails with a file');
  assert.equal(make({ account: 'x@example.com' }).schedule, '@email');
  assert.equal(make({ name: ' My  own ' }).name, 'My own');
  assert.throws(() => make({ agentId: 'nobody' }), /No such Bot/);
  assert.throws(() => make({ does: ' ' }), /Say what the Bot should do/);
});
