import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useFakeClaudeApi } from '../helpers/fake-claude-api.mjs';
import { fakeHands } from '../helpers/fake-hands.mjs';
import { startFakeNotch } from '../helpers/fake-notch.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';
import { until } from '../helpers/talk.mjs';

const NOTCH_PORT = 9697;
const sandbox = useSandbox({
  BROK_NOTCH_URL: `http://127.0.0.1:${NOTCH_PORT}`,
  BROK_CLAUDE: path.join(import.meta.dirname, '../helpers/fake-plan-line.mjs'),
  BROK_PLAN_ANSWER_MS: '3000',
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
  agents: { brok: { id: 'brok', name: 'Brok', kind: 1, access: 'full' } },
  settings: { mainAgentId: 'brok' },
  transcripts: { brok: [] },
});
useFakeClaudeApi();
const sendsOn = globalThis.fetch;
const quick = { answer: 'NO', asked: [], waits: null };
globalThis.fetch = async (address, options) => {
  const { messages } = JSON.parse(options?.body || '{}');
  const question = messages?.[0]?.content;
  if (typeof question !== 'string' || !question.includes('<said>')) return sendsOn(address, options);
  quick.asked.push(question);
  await quick.waits;
  return Response.json({ content: [{ type: 'text', text: quick.answer }] });
};
const Mac = await import('../../backend/src/modules/mac/index.ts');
const { firstWish } = await import('../../backend/src/modules/mac/job/early/firstWish.ts');
const { takeLine } = await import('../../backend/src/modules/mac/job/plan/spare.ts');
const { db } = await import('../../backend/src/lib/store.ts');
const { startStep } = await import('../../backend/src/modules/engine/steps.ts');
const { Early } = Mac;
const useMac = goal => Mac.TOOLS.find(tool => tool.name === 'use_mac').run('brok', { goal });

const HEARD = path.join(sandbox.folder, 'heard.jsonl');
const asked = () =>
  fs
    .readFileSync(HEARD, 'utf8')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map(JSON.parse)
    .filter(entry => entry.content)
    .map(({ content }) => content.map(block => block.text || '').join('\n'));
const answers = (...replies) =>
  fs.writeFileSync(path.join(sandbox.folder, 'replies.json'), JSON.stringify(replies));
const act = (...steps) => ({ result: JSON.stringify({ doing: 'Working', steps }) });
const finish = report => ({ result: JSON.stringify({ done: true, report }) });
const steps = () => hands.asked.filter(([op]) => op === 'act').map(([, step]) => step.kind);
const cards = () => db.transcripts.brok.flatMap(({ body }) => body.message?.mac || []);
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

let notch;
let hands;
let turn = 0;

before(async () => {
  notch = await startFakeNotch(NOTCH_PORT, sandbox.folder);
  notch.answers['/hands'] = given => hands.answer(given);
});
beforeEach(() => {
  hands = fakeHands();
  fs.writeFileSync(HEARD, '');
  answers();
  turn++;
  Object.assign(quick, { answer: 'NO', asked: [], waits: null });
});
after(() => {
  takeLine('claude-sonnet-5-6').close();
  return notch.stop();
});
const hear = said => Early.hear({ turn: `turn${turn}`, said });

const PLACES = [
  { name: 'google calendar', target: 'https://calendar.google.com' },
  { name: 'calendar', target: 'Calendar' },
  { name: 'linear', target: 'https://linear.app' },
  { name: 'notes', target: 'Notes' },
];
const wish = said => firstWish(said, PLACES)?.target ?? null;

test('only a clear wish to open something known starts early', () => {
  assert.equal(wish('Open Linear and find'), 'https://linear.app');
  assert.equal(wish('Hey Brok, can you open up my Google Calendar please'), 'https://calendar.google.com');
  assert.equal(wish('okay, go to example.com and'), 'https://example.com');
  assert.equal(wish('Hey, Brooke. Open Linear and'), 'https://linear.app');
  assert.equal(wish('Broke, open Linear and'), 'https://linear.app');
  assert.equal(wish('A broke Open Linear and explain me'), 'https://linear.app');
  assert.equal(wish('He broke, open Linear and'), 'https://linear.app');
  assert.equal(wish('He opened Linear and'), null);
  assert.equal(wish('A broken open Linear and'), null);
  for (const said of [
    'Open question about the rent',
    'What did Linear say',
    'I should open Linear some time',
    'Open',
    'Open notesomething',
    'Delete the notes',
  ])
    assert.equal(wish(said), null, said);
});

test('it opens the place while they speak, and does the rest once they are done', async () => {
  answers(act(), act({ kind: 'press', n: 5 }), finish('Told Nova.'));
  assert.equal(hear('Open example.com'), false);
  assert.equal(hear('Open example.com and find'), true);
  await until(() => steps().includes('open'));
  await until(() => asked().length === 1);
  assert.match(asked()[0], /still speaking[\s\S]*Open example\.com and find/);
  await pause(150);
  assert.equal(asked().length, 1);
  assert.deepEqual(cards(), []);
  hear('Open example.com and find the login bug');
  await until(() => asked().length === 2);
  await pause(150);
  assert.deepEqual(steps(), ['open']);
  const note = Early.heardWhole('brok', '[voice] Open example.com and find the login bug.');
  assert.match(note, /Call use_mac once/);
  assert.equal(await useMac('Find the login bug'), 'Done.\n\nTold Nova.');
  assert.deepEqual(steps(), ['open', 'press']);
  const card = cards().at(-1);
  assert.equal(card.status, 'done');
  assert.deepEqual(
    card.steps.map(({ kind, isEarly }) => [kind, !!isEarly]),
    [
      ['open', true],
      ['press', false],
    ],
  );
});

test('it opens a new note and writes in it while they speak, and sends only afterwards', async () => {
  hands.focused = { role: 'TextField', label: 'Title' };
  answers(
    act({ kind: 'press', n: 1 }, { kind: 'type', text: 'Milk', n: 4 }, { kind: 'press', n: 5 }),
    act({ kind: 'press', n: 5 }),
    finish('Written.'),
  );
  hear('Open example.com and make a note called milk');
  await until(() => steps().includes('type'));
  await pause(150);
  assert.deepEqual(steps(), ['open', 'press', 'focus', 'type']);
  Early.heardWhole('brok', '[voice] Open example.com and make a note called milk and keep it.');
  assert.match(await useMac('Make a note'), /Written/);
  assert.deepEqual(steps(), ['open', 'press', 'focus', 'type', 'press']);
  assert.match(asked()[1], /1\. pressed “New note”[\s\S]*3\. failed: the user had more to say/);
});

test('while they speak it only adds to an empty field, it never replaces', async () => {
  hands.focused = { role: 'TextArea', label: 'Body' };
  answers(act({ kind: 'fill', fields: [{ n: 2, text: 'Milk' }] }), act(), finish('Written.'));
  hear('Open example.com and write milk');
  await until(() => steps().includes('type'));
  const typed = hands.asked.filter(([op, step]) => op === 'act' && step.kind === 'type');
  assert.equal(typed.length, 1);
  assert.equal(typed[0][1].replace, false);
  Early.heardWhole('brok', '[voice] Open example.com and write milk.');
  assert.match(await useMac('Write milk'), /^Done/);
});

test('it holds back as soon as they seem to change their mind', async () => {
  answers(act(), act({ kind: 'press', n: 1 }), finish('Left it.'));
  hear('Open example.com and');
  await until(() => asked().length === 1);
  fs.writeFileSync(
    path.join(sandbox.folder, 'replies.json'),
    JSON.stringify([{ parts: [{ wait: 200 }, act({ kind: 'press', n: 1 }).result] }, finish('Left it.')]),
  );
  hear('Open example.com and make a note');
  await until(() => asked().length === 2);
  hear('Open example.com and make a note no wait');
  await pause(400);
  assert.deepEqual(steps(), ['open']);
  Early.heardWhole('brok', '[voice] Open example.com and make a note, no wait, leave it.');
  assert.match(await useMac('Leave it'), /Left it/);
  assert.deepEqual(steps(), ['open']);
});

test('a step written before they changed their mind is not done', async () => {
  answers(act({ kind: 'press', n: 5 }), finish('Changed.'));
  hear('Open example.com and press');
  await until(() => asked().length === 1);
  hear('Open example.com and press no wait just read it');
  Early.heardWhole('brok', '[voice] Open example.com and press, no wait, just read it.');
  assert.match(await useMac('Read it'), /Changed/);
  assert.deepEqual(steps(), ['open']);
  assert.match(
    asked()[1],
    /had more to say[\s\S]*Their whole request: "Open example\.com and press, no wait/,
  );
});

test('when they say nothing after all, it stops', async () => {
  answers(act());
  hear('Open example.com and');
  await until(() => Mac.progress());
  const before = cards().length;
  assert.equal(Early.drop(`turn${turn}`), true);
  await until(() => !Mac.progress());
  assert.equal(cards().length, before);
  assert.equal(Early.heardWhole('brok', 'hello'), '');
  assert.equal(hear('Open example.com and more'), false);
});

const isIdle = () => Mac.progress() === null;
const GAME = '[voice] Play this game for me.';

test('a clear request starts at once, and the answer of Brok joins it', async () => {
  quick.answer = 'YES';
  answers(act({ kind: 'press', n: 1 }), finish('Played it.'));
  const stopGuessing = Early.guess('brok', GAME);
  await until(() => steps().includes('press'), 'the job started by itself');
  assert.match(quick.asked[0], /Play this game for me/);
  assert.match(await useMac('Play the game'), /Played it/);
  stopGuessing();
  assert.equal(hands.asked.filter(([op]) => op === 'begin').length, 1);
  await until(isIdle);
});

test('when Brok only answers, the job it did not want is stopped', async () => {
  quick.answer = 'YES';
  answers(act({ kind: 'wait' }), act({ kind: 'wait' }), act({ kind: 'wait' }), finish('x'));
  hands.instead.see = () =>
    new Promise(resolve => setTimeout(resolve, 200, { app: 'Notes', pid: 10, items: [] }));
  const stopGuessing = Early.guess('brok', GAME);
  await until(() => !isIdle(), 'it started');
  stopGuessing();
  await until(isIdle, 'it stopped');
  answers(finish('A new job.'));
  hands.instead.see = undefined;
  assert.match(await useMac('Something else'), /A new job/);
});

test('nothing starts for talk, for typed words, or once Brok has answered', async () => {
  assert.equal(Early.guess('brok', 'Play this game for me.'), null);
  const stopTalk = Early.guess('brok', '[voice] What a good manga.');
  await until(() => quick.asked.length === 1);
  await pause(50);
  stopTalk();
  let answer;
  quick.answer = 'YES';
  quick.waits = new Promise(resolve => (answer = resolve));
  const stopLate = Early.guess('brok', GAME);
  stopLate();
  answer();
  await pause(50);
  assert.ok(isIdle());
  assert.deepEqual(
    hands.asked.filter(([op]) => op === 'begin'),
    [],
  );
});

test('a job Brok starts first is not started twice', async () => {
  let answer;
  quick.answer = 'YES';
  quick.waits = new Promise(resolve => (answer = resolve));
  answers(act({ kind: 'press', n: 1 }), finish('Once.'));
  const stopGuessing = Early.guess('brok', GAME);
  const working = useMac('Play the game');
  answer();
  assert.match(await working, /Once/);
  stopGuessing();
  assert.equal(hands.asked.filter(([op]) => op === 'begin').length, 1);
});

test('a short follow up is judged with the job before it', async () => {
  answers(finish('Xcode is open.'));
  await useMac('Open Xcode');
  quick.answer = 'YES';
  answers(finish('Closed.'));
  const stopGuessing = Early.guess('brok', '[voice] Never mind. Close it.');
  await until(() => quick.asked.length === 1);
  assert.match(quick.asked[0], /<before>\nOpen Xcode/);
  assert.match(await useMac('Close Xcode'), /Closed/);
  stopGuessing();
});

const FULL = 'Play some jazz for me on this page';

test('any clear request starts while they speak, and what does something waits', async () => {
  quick.answer = 'YES';
  const press = { kind: 'press', n: 5 };
  answers(act({ kind: 'find', text: 'jazz' }, press), act(press), finish('Jazz is on.'));
  hear('Play some');
  await pause(30);
  assert.equal(quick.asked.length, 0);
  hear('Play some jazz for me');
  await until(() => steps().includes('find'), 'it started while they spoke');
  await pause(100);
  assert.ok(!steps().includes('press'));
  hear(FULL);
  assert.match(Early.heardWhole('brok', `[voice] ${FULL}.`), /Call use_mac once/);
  const whenAnswered = Early.whenAnswered();
  assert.match(await useMac('Play jazz'), /Jazz is on/);
  whenAnswered();
  assert.ok(steps().includes('press'));
  await until(isIdle);
});

test('it asks at a pause, not for every word, and never twice about the same words', async () => {
  hear('What a good');
  hear('What a good manga');
  assert.equal(quick.asked.length, 0);
  hear('What a good manga');
  await until(() => quick.asked.length === 1);
  await pause(50);
  hear('What a good manga.');
  hear('What a good manga.');
  const stopGuessing = Early.guess('brok', '[voice] What a good manga.');
  await pause(50);
  assert.equal(quick.asked.length, 1);
  assert.ok(isIdle());
  stopGuessing();
});

test('an answer that comes after they were done, or that Brok did not want, starts nothing that stays', async () => {
  let answer;
  quick.answer = 'YES';
  quick.waits = new Promise(resolve => (answer = resolve));
  hear('Play some jazz for me');
  await until(() => quick.asked.length === 1);
  Early.drop(`turn${turn}`);
  answer();
  await pause(50);
  assert.ok(isIdle());
});

test('a request started too early is stopped when Brok only answers', async () => {
  quick.answer = 'YES';
  answers(act({ kind: 'press', n: 5 }), finish('Never.'));
  hear('Play some jazz for me');
  await until(() => !isIdle(), 'it started');
  await until(() => asked().length === 1);
  Early.heardWhole('brok', '[voice] Play some jazz for me, is what he said.');
  Early.whenAnswered()();
  await until(isIdle, 'it stopped');
});

test('a guess is stopped at once when Brok does it with a command instead', async () => {
  quick.answer = 'YES';
  hands.instead.see = () =>
    new Promise(resolve => setTimeout(resolve, 200, { app: 'Finder', pid: 10, items: [] }));
  answers(act({ kind: 'wait' }), act({ kind: 'wait' }), finish('Never.'));
  Early.guess('brok', '[voice] Make a project folder for me.');
  await until(() => !isIdle(), 'it started');
  startStep('brok', 'brok', 'Read', { file_path: '/tmp/a' });
  assert.ok(!Mac.progress().stopped);
  startStep('brok', 'brok', 'Bash', { command: 'mkdir a' });
  await until(isIdle, 'it stopped');
  let answer;
  quick.waits = new Promise(resolve => (answer = resolve));
  Early.guess('brok', '[voice] Make another folder for me.');
  startStep('brok', 'brok', 'Bash', { command: 'mkdir b' });
  answer();
  await pause(50);
  assert.ok(isIdle());
});
