import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useSandbox } from '../helpers/sandbox.mjs';

const box = useSandbox();
process.env.BROK_FILM_PORT = '9';
const bot = (id, name, more = {}) => ({ id, name, kind: 1, ...more });
box.writeDatabase({
  agents: {
    brok: bot('brok', 'Brok'),
    patch: bot('patch', 'Patch'),
    nova: bot('nova', 'Nova', { purpose: 'Research' }),
    quill: bot('quill', 'Quill', { purpose: 'Checks and tests things' }),
  },
  settings: { mainAgentId: 'brok' },
});
const { db } = await import('../../backend/src/lib/store.ts');
const Transcript = await import('../../backend/src/lib/transcript.ts');
const Checks = await import('../../backend/src/modules/checks/index.ts');
const Approvals = await import('../../backend/src/modules/approvals/index.ts');
const { callTool } = await import('../../backend/src/modules/tools/callTool.ts');

const page = path.join(process.env.HOME, 'code/game/index.html');
fs.mkdirSync(path.dirname(page), { recursive: true });
fs.writeFileSync(page, '<h1>Game</h1>');

const WORDS = 'make it look like a keynote with a big stage and add sound when you win';
let busy;
let results;
let sent;
let runs;
let row;
let running;
let interrupted;
let dropped;
let isQueued;

const say = (checkerId, wish, works) =>
  callTool(checkerId, 'check_result', { wish, works, saw: `Saw ${wish}` });
Checks.use({
  runningIds: () => busy,
  runningChat: id => (running?.checkerId === id ? running.tid : ''),
  dropWaiting: (id, tid) => dropped.push([id, tid]),
  isFull: () => false,
  interrupt: id => interrupted.push(id),
  sendUserMessage: (id, text) => sent.push([id, text]),
  quickJson: async () => ({
    wishes: [
      { words: 'a big stage', look: 'There is a stage' },
      { words: 'not in the message', look: 'Made up' },
      { words: 'sound when you win', look: 'A sound plays' },
    ],
  }),
  runFresh(checkerId, prompt, done, tid) {
    runs.push({ checkerId, prompt, tid });
    if (!isQueued) running = { checkerId, tid };
    Transcript.append(tid, { kind: 'message', role: 'assistant', content: 'done' });
    results
      .shift()(checkerId)
      .then(() => {
        running = null;
        done(true, 'done');
      });
  },
});
const work = (more = {}) => ({
  agentId: 'patch',
  asked: `[note]\n${WORDS}`,
  said: 'The stage is in.',
  worked: true,
  isHidden: false,
  isRoutine: false,
  isStopped: false,
  seen: { file: page },
  ...more,
});
const check = () => Transcript.find('patch', row.entryId).body.check;
const states = () => check().wishes.map(({ state }) => state);
const place = () => ({ agentId: 'patch', rowId: row.entryId });

beforeEach(() => {
  db.transcripts = {};
  busy = [];
  sent = [];
  runs = [];
  results = [];
  running = null;
  interrupted = [];
  dropped = [];
  isQueued = false;
  row = Transcript.append('patch', { kind: 'message', role: 'user', content: WORDS });
});

test('another Bot checks every wish and all is there', async () => {
  results = [
    async id => {
      await say(id, 1, 'yes');
      await say(id, 2, 'yes');
    },
  ];
  await Checks.workEnded(work());
  assert.equal(check().state, 'done');
  assert.deepEqual(states(), ['ok', 'ok']);
  assert.deepEqual(check().by, { id: 'quill', name: 'Quill' });
  assert.match(runs[0].prompt, /http:\/\/localhost:\d+\/index\.html/);
  assert.equal(db.transcripts[runs[0].tid], undefined);
  assert.deepEqual(sent, []);
});

test('what is missing goes back to the worker once and only that is checked again', async () => {
  results = [
    async id => {
      await say(id, 1, 'yes');
      await say(id, 2, 'no');
    },
    id => say(id, 2, 'yes'),
  ];
  await Checks.workEnded(work());
  assert.equal(check().state, 'missing');
  assert.equal(check().isFixing, true);
  assert.match(sent[0][1], /sound when you win/);
  assert.doesNotMatch(sent[0][1], /a big stage/);
  await Checks.workEnded(work({ asked: sent[0][1] }));
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(check().state, 'done');
  assert.deepEqual(states(), ['ok', 'ok']);
  assert.doesNotMatch(runs[1].prompt, /a big stage/);
});

test('a wish without a result is honestly not sure', async () => {
  results = [id => say(id, 1, 'yes')];
  await Checks.workEnded(work());
  assert.deepEqual(states(), ['ok', 'unsure']);
});

test('the user can leave out what is missing', async () => {
  results = [
    async id => {
      await say(id, 1, 'yes');
      await say(id, 2, 'no');
    },
  ];
  await Checks.workEnded(work());
  busy = ['patch'];
  Checks.OPS['check-leave'](place());
  assert.deepEqual([check().state, ...states()], ['done', 'ok', 'left']);
  assert.match(sent.at(-1)[1], /leave these out/);
});

test('a checker may only look, and only at that address', async () => {
  let tries;
  results = [
    async id => {
      const [address] = /http:\S+/.exec(runs[0].prompt);
      const may = async (tool, input = {}) => (await Approvals.decide(id, tool, input)).behavior;
      tries = {
        open: await may('mcp__browser__browser_navigate', { url: address }),
        click: await may('mcp__browser__browser_click'),
        elsewhere: await may('mcp__browser__browser_navigate', { url: 'https://example.com' }),
        shell: await may('Bash', { command: 'ls' }),
        evaluate: await may('mcp__browser__browser_evaluate'),
        tool: await callTool(id, 'list_tasks', {}).then(
          () => 'allow',
          () => 'deny',
        ),
      };
    },
  ];
  await Checks.workEnded(work());
  assert.deepEqual(tries, {
    open: 'allow',
    click: 'allow',
    elsewhere: 'deny',
    shell: 'deny',
    evaluate: 'deny',
    tool: 'deny',
  });
  await assert.rejects(say('quill', 1, 'yes'), /nothing to check/);
});

test('no check when it makes no sense', async () => {
  for (const more of [
    { worked: false },
    { isHidden: true },
    { isRoutine: true },
    { isStopped: true },
    { seen: undefined },
    { asked: 'something else' },
    { said: 'Which colour do you want?' },
  ])
    await Checks.workEnded(work(more));
  db.agents.patch.checks = 'never';
  await Checks.workEnded(work());
  delete db.agents.patch.checks;
  assert.equal(check(), undefined);
});

test('a page that will not open stops the check and says so', async () => {
  await Checks.workEnded(work({ seen: { file: '/nowhere/index.html' } }));
  assert.equal(check().state, 'stopped');
  assert.match(check().why, /could not be opened/);
});

test('a checker busy with other work keeps its tools, and skipping only drops the check', async () => {
  isQueued = true;
  let seen;
  results = [
    async id => {
      seen = await Approvals.decide(id, 'mcp__browser__browser_evaluate', {});
      await assert.rejects(say(id, 1, 'yes'), /nothing to check/);
      Checks.OPS['check-stop'](place());
    },
  ];
  await Checks.workEnded(work());
  assert.doesNotMatch(seen.message ?? '', /only checking/);
  assert.deepEqual(interrupted, []);
  assert.deepEqual(dropped, [['quill', `check:${row.entryId}`]]);
  assert.equal(check().state, 'stopped');
});

test('skipping a running check ends that run', async () => {
  results = [async () => Checks.OPS['check-stop'](place())];
  await Checks.workEnded(work());
  assert.deepEqual(interrupted, ['quill']);
  assert.equal(check().state, 'stopped');
});

test('a page that is not running costs no run', async () => {
  await Checks.workEnded(work({ seen: { url: 'http://127.0.0.1:9' } }));
  assert.equal(runs.length, 0);
  assert.match(check().why, /not running/);
});

test('other work does not count as the fix, and a paused Bot is not asked for one', async () => {
  results = [id => say(id, 2, 'no')];
  await Checks.workEnded(work());
  await Checks.workEnded(work({ asked: 'rename a variable' }));
  assert.equal(check().state, 'missing');
  assert.equal(runs.length, 1);
  Checks.OPS['check-stop'](place());
  const other = 'please add a big stage and a sound when you win';
  row = Transcript.append('patch', { kind: 'message', role: 'user', content: other });
  db.control = { paused: { patch: true }, pausedAll: false, caps: {}, botCaps: {} };
  sent = [];
  results = [id => say(id, 1, 'no')];
  await Checks.workEnded(work({ asked: other }));
  delete db.control;
  assert.equal(check().state, 'done');
  assert.deepEqual(sent, []);
});
