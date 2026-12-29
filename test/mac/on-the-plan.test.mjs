import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { finish, useFakeClaudeApi } from '../helpers/fake-claude-api.mjs';
import { fakeHands } from '../helpers/fake-hands.mjs';
import { startFakeNotch } from '../helpers/fake-notch.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';
import { until } from '../helpers/talk.mjs';

const NOTCH_PORT = 9686;
const sandbox = useSandbox({
  BROK_NOTCH_URL: `http://127.0.0.1:${NOTCH_PORT}`,
  BROK_CLAUDE: path.join(import.meta.dirname, '../helpers/fake-plan-line.mjs'),
  BROK_PLAN_ANSWER_MS: '3000',
  ANTHROPIC_API_KEY: 'never-for-the-plan',
});
process.env.FAKE_PLAN = sandbox.folder;
sandbox.writeConfig({
  agentMode: 'claude',
  boxes: false,
  apiProvider: 'anthropic',
  apiModel: 'claude-haiku-5-5',
});
fs.writeFileSync(process.env.BROK_KEYS_FILE, JSON.stringify({ 'Brok Settings/apiKey': 'made-up-key' }));
sandbox.writeDatabase({
  agents: { brok: { id: 'brok', name: 'Brok', kind: 1, access: 'ask' } },
  settings: { mainAgentId: 'brok' },
  transcripts: { brok: [] },
});
const api = useFakeClaudeApi();
const { db } = await import('../../backend/src/lib/store.ts');
const Mac = await import('../../backend/src/modules/mac/index.ts');

const { chooseMind } = await import('../../backend/src/modules/mac/job/mind.ts');
const { FirstObject } = await import('../../backend/src/modules/mac/job/plan/firstObject.ts');
const useMac = () => Mac.TOOLS.find(tool => tool.name === 'use_mac').run('brok', { goal: 'Tidy the note' });

const HEARD = path.join(sandbox.folder, 'heard.jsonl');
const heard = () => fs.readFileSync(HEARD, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const begun = () => heard().filter(entry => entry.began);
const questions = () => heard().filter(entry => entry.content);
const wordsOf = ({ content }) => content.map(block => block.text || `(${block.type})`).join('\n');
const answers = (...replies) =>
  fs.writeFileSync(path.join(sandbox.folder, 'replies.json'), JSON.stringify(replies));
const act = (...steps) => ({ result: JSON.stringify({ doing: 'Working', steps }) });
const press = { kind: 'press', n: 1 };
const isAlive = pid => {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
};
const doneSteps = () => hands.asked.filter(([op]) => op === 'act').map(([, step]) => step.kind);

let notch;
let hands;
const realNow = Date.now;

before(async () => {
  notch = await startFakeNotch(NOTCH_PORT, sandbox.folder);
  notch.answers['/hands'] = given => hands.answer(given);
});
beforeEach(() => {
  const later = Date.now() + 3 * 3600_000;
  const shift = later - realNow();
  Date.now = () => realNow() + shift;
  hands = fakeHands();
  api.reset();
  fs.writeFileSync(HEARD, '');
  answers();
});
after(() => {
  Date.now = realNow;
  return notch.stop();
});

test('a job runs on the plan in one line of talk, without the key and without tools', async () => {
  answers(act(press), act({ kind: 'wait', ms: 5 }));
  assert.equal(await useMac(), 'Done.\n\nAll done.');
  assert.deepEqual(doneSteps(), ['press', 'wait']);
  assert.equal(api.asked.length, 0);
  const [line, ...others] = begun();
  assert.equal(others.length, 0);
  assert.deepEqual(line.secrets, []);
  assert.equal(line.began[line.began.indexOf('--tools') + 1], '');
  assert.equal(line.began[line.began.indexOf('--model') + 1], 'claude-sonnet-5-6');
  const [first, second] = questions().map(wordsOf);
  assert.match(first, /Goal from the user: Tidy the note/);
  assert.match(second, /^1\. pressed “New note”/);
  assert.doesNotMatch(second, /Goal from the user/);
  const parts = questions().flatMap(({ content }) => content);
  assert.ok(parts.every(part => Object.keys(part).join() === 'type,text'));
  assert.equal(db.usage.at(-1).account, 'default');
  await until(() => !isAlive(line.pid), 'the line to close');
});

test('steps start while the answer is still being written', async () => {
  const parts = [
    'Sure: {"doing":"Open","steps":[{"kind":"press","n":1}',
    { wait: 400 },
    ']} {"steps":[{"kind":"wait"}]}',
  ];
  answers({ parts });
  const job = useMac();
  await until(() => doneSteps().length === 1, 'the first step');
  assert.equal(questions().length, 1);
  assert.equal(await job, 'Done.\n\nAll done.');
  assert.deepEqual(doneSteps(), ['press']);
});

test('a line that ends in the middle goes on in a new one that knows the story', async () => {
  answers({ parts: ['{"doing":"Open","steps":[{"kind":"press","n":1}', { wait: 200 }, { die: true }] });
  assert.equal(await useMac(), 'Done.\n\nAll done.');
  assert.deepEqual(doneSteps(), ['press']);
  assert.equal(begun().length, 2);
  assert.match(
    wordsOf(questions().at(-1)),
    /Goal from the user[^]*The connection dropped[^]*pressed “New note”/,
  );
});

test('a long job moves to a fresh line and brings its own answers along', async () => {
  answers({ ...act(press), tokens: 70_000 });
  assert.equal(await useMac(), 'Done.\n\nAll done.');
  assert.equal(new Set(questions().map(({ pid }) => pid)).size, 2);
  assert.match(
    wordsOf(questions().at(-1)),
    /middle of this job[^]*Goal from the user[^]*You answered: \{"doing":"Working"[^]*pressed/,
  );
});

test('when Claude Code cannot answer, the key takes over in the same job', async () => {
  answers(act(press), { failed: true, result: 'Please run /login' });
  api.script.push(finish('Done with the key.'));
  assert.equal(await useMac(), 'Done.\n\nDone with the key.');
  assert.deepEqual(doneSteps(), ['press']);
  const { messages, model } = api.asked.at(-1);
  assert.equal(model, 'claude-haiku-5-5');
  assert.deepEqual(
    messages.map(({ role }) => role),
    ['user', 'assistant', 'user'],
  );
  assert.equal(messages[1].content[0].id, messages[2].content[0].tool_use_id);
  assert.equal(chooseMind().isOnPlan, undefined);
});

test('a plan that has run out is noted and left alone for a while', async () => {
  answers({ result: 'You’ve hit your limit, resets 3pm' });
  api.script.push(finish('Done with the key.'));
  assert.equal(await useMac(), 'Done.\n\nDone with the key.');
  assert.match(db.accountLimits.default.message, /hit your limit/);
  assert.equal(chooseMind().isOnPlan, undefined);
});

test('an answer that never comes does not hold the job for ever', async () => {
  answers({ parts: [{ wait: 20_000 }] });
  api.script.push(finish('Done with the key.'));
  assert.equal(await useMac(), 'Done.\n\nDone with the key.');
  await until(() => !isAlive(begun()[0].pid), 'the line to close');
});

test('stop ends the line at once', async () => {
  answers({ parts: [{ wait: 20_000 }] });
  const job = useMac();
  await until(() => questions().length === 1, 'the question');
  Mac.steer('brok', 'stop');
  assert.match(await job, /The user stopped you/);
  await until(() => !isAlive(begun()[0].pid), 'the line to close');
});

test('an answer that is no act and no report does nothing', async () => {
  answers({ result: 'I am not sure what to do.' });
  assert.equal(await useMac(), 'Done.\n\nAll done.');
  assert.match(wordsOf(questions().at(-1)), /^No steps given/);
});

test('only the first object of an answer counts, however it is cut', () => {
  const answer = 'ok ```{"a":"} \\" {","b":[{"c":1}]}``` {"d":2}';
  for (const size of [1, 3, answer.length]) {
    const reply = new FirstObject();
    let taken = '';
    for (let at = 0; at < answer.length; at += size) taken += reply.take(answer.slice(at, at + size));
    assert.equal(taken, '{"a":"} \\" {","b":[{"c":1}]}');
    assert.ok(reply.isWhole);
  }
});
