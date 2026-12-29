import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { act, finish, useFakeClaudeApi } from '../helpers/fake-claude-api.mjs';
import { fakeHands } from '../helpers/fake-hands.mjs';
import { startFakeNotch } from '../helpers/fake-notch.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';
import { until } from '../helpers/talk.mjs';

const NOTCH_PORT = 9698;
const sandbox = useSandbox({ BROK_NOTCH_URL: `http://127.0.0.1:${NOTCH_PORT}` });
sandbox.writeConfig({ boxes: false, apiProvider: 'anthropic', apiModel: 'claude-haiku-5-5' });
fs.writeFileSync(process.env.BROK_KEYS_FILE, JSON.stringify({ 'Brok Settings/apiKey': 'made-up-key' }));
sandbox.writeDatabase({
  agents: { brok: { id: 'brok', name: 'Brok', kind: 1, access: 'ask' } },
  settings: { mainAgentId: 'brok' },
  transcripts: { brok: [] },
});
const api = useFakeClaudeApi();
const Mac = await import('../../backend/src/modules/mac/index.ts');
const { StepReader } = await import('../../backend/src/modules/mac/job/stepReader.ts');
const useMac = () => Mac.TOOLS.find(tool => tool.name === 'use_mac').run('brok', { goal: 'Tidy the note' });

let notch;
let hands;
const doneSteps = () => hands.asked.filter(([op]) => op === 'act').map(([, step]) => step.kind);
const waitForSteps = count => until(() => doneSteps().length >= count, `${count} steps`);
const lastTold = () => JSON.stringify(api.asked.at(-1).messages.at(-1));
const done = finish('All done.');

before(async () => {
  notch = await startFakeNotch(NOTCH_PORT, sandbox.folder);
  notch.answers['/hands'] = given => hands.answer(given);
});
beforeEach(() => {
  hands = fakeHands();
  api.reset();
});
after(() => notch.stop());

test('steps are read one by one, however the text is cut', () => {
  const steps = [
    { kind: 'type', text: 'a "quoted" } ] , \\ "steps": [ {', n: 2 },
    {
      kind: 'fill',
      fields: [
        { n: 1, text: '{' },
        { n: 2, text: ']' },
      ],
    },
    { kind: 'menu', path: ['File', 'Export'] },
  ];
  const whole = JSON.stringify({ doing: 'Say "hi"', steps });
  for (const size of [1, 2, 7, whole.length]) {
    const reader = new StepReader();
    const read = [];
    for (let at = 0; at < whole.length; at += size) read.push(...reader.read(whole.slice(at, at + size)));
    assert.deepEqual(read, steps);
    assert.equal(reader.doing, 'Say "hi"');
  }
});

test('the first step is done while the model still writes the next one', async () => {
  api.script.push(
    {
      pieces: [
        '{"doing":"Opening it","steps":[{"kind":"press","n":1}',
        async () => {
          await waitForSteps(1);
          assert.equal(Mac.progress().doing, 'Opening it');
          return ',{"kind":"wait","ms":5}]}';
        },
      ],
    },
    done,
  );
  assert.equal(await useMac(), 'Done.\n\nAll done.');
  assert.deepEqual(doneSteps(), ['press', 'wait']);
  assert.match(lastTold(), /1\. pressed “New note”\\n2\. waited/);
  assert.equal(api.asked[0].tools[0].eager_input_streaming, true);
});

test('nothing after a failed step is done, also when it arrives later', async () => {
  api.script.push(
    {
      pieces: [
        '{"doing":"Trying","steps":[{"kind":"press","n":99}',
        ',{"kind":"press","n":1}',
        ',{"kind":"wait"}]}',
      ],
    },
    done,
  );
  await useMac();
  assert.deepEqual(doneSteps(), []);
  assert.match(lastTold(), /1\. failed: .*The steps after it were not done/);
});

test('an answer that is cut off keeps what was done and goes on', async () => {
  api.script.push(
    { pieces: ['{"doing":"Trying","steps":[{"kind":"press","n":1},{"kind":"pre'], stop: 'max_tokens' },
    done,
  );
  assert.equal(await useMac(), 'Done.\n\nAll done.');
  assert.deepEqual(doneSteps(), ['press']);
  assert.match(lastTold(), /1\. pressed “New note”\\nYour answer was cut off here/);
});

test('a lost connection never repeats steps that were done', async () => {
  const lose = async () => {
    await waitForSteps(1);
    throw new TypeError('terminated');
  };
  api.script.push({ pieces: ['{"doing":"Trying","steps":[{"kind":"press","n":1}', lose] }, done);
  assert.equal(await useMac(), 'Done.\n\nAll done.');
  assert.deepEqual(doneSteps(), ['press']);
  assert.match(lastTold(), /The connection dropped in the middle of your answer/);
});

test('stop in the middle of an answer ends the job after the step it is in', async () => {
  const stop = async () => {
    await waitForSteps(1);
    Mac.steer('brok', 'stop');
    return ',{"kind":"press","n":1}]}';
  };
  api.script.push({ pieces: ['{"doing":"One","steps":[{"kind":"wait"}', stop] });
  assert.match(await useMac(), /The user stopped you/);
  assert.deepEqual(doneSteps(), ['wait']);
  assert.equal(hands.asked.at(-1)[0], 'end');
});

test('a report is not taken for steps', async () => {
  const report = JSON.stringify({ done: true, report: 'Fine', steps: [{ kind: 'press', n: 1 }] });
  api.script.push({ name: 'finish', pieces: [report] });
  assert.equal(await useMac(), 'Done.\n\nFine');
  assert.deepEqual(doneSteps(), []);
});

test('the start of the talk stays the same for several rounds, so it is read from the cache', async () => {
  for (let round = 0; round < 6; round++) api.script.push(act('Looking', { kind: 'wait' }));
  api.script.push(done);
  await useMac();
  const texts = api.asked.map(({ messages }) => messages.map(message => JSON.stringify(message)));
  const isKept = texts.slice(1).map((now, at) => texts[at].every((message, place) => message === now[place]));
  assert.ok(isKept.filter(Boolean).length >= 4, `${isKept}`);
});

test('new words from the user stop the steps that were still to come', async () => {
  const speak = async () => {
    await waitForSteps(1);
    Mac.steer('brok', 'Use the other window');
    return ',{"kind":"press","n":1}]}';
  };
  api.script.push({ pieces: ['{"doing":"One","steps":[{"kind":"wait"}', speak] }, done);
  assert.equal(await useMac(), 'Done.\n\nAll done.');
  assert.deepEqual(doneSteps(), ['wait']);
  assert.match(lastTold(), /steps after it were not done.*The user just said: Use the other window/);
});

test('with several screens the model hears what is on each, so "this app" is not a guess', async () => {
  hands.instead.pointed = () => ({
    app: 'Notes',
    screens: [
      { place: 'the left screen', hasMouse: true, app: 'Numbers' },
      { place: 'the right screen', hasMouse: false, app: 'Notes' },
    ],
    recent: [{ app: 'Notes', secondsAgo: 4 }],
  });
  api.script.push(done);
  await useMac();
  const told = JSON.stringify(api.asked[0].messages);
  assert.match(told, /the left screen: Numbers \(mouse here\)/);
  assert.match(told, /Used last: Notes 4 s ago/);
});
