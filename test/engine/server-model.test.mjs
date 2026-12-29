import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { FAKE_CLAUDE, toolsOf } from '../helpers/bot-tools.mjs';
import { startFakeModel } from '../helpers/fake-model.mjs';
import { answers, notices, steps, talkTo, until } from '../helpers/talk.mjs';

let brok;
let model;
let talk;

before(async () => {
  model = await startFakeModel(9899);
  const database = structuredClone(TEAM);
  database.agents.nova.brain = { via: 'server', model: 'small-model' };
  database.agents.nova.access = 'full';
  brok = await startBrok(9895, database, { BROK_CLAUDE: FAKE_CLAUDE }, { serverUrl: model.url });
  talk = talkTo(brok);
});
after(async () => {
  await brok.stop();
  model.stop();
});

test('an answer from a server model arrives whole', async () => {
  const rows = await talk.newRows('nova', () => talk.send('nova', 'scene:hello'));
  assert.deepEqual(answers(rows), ['Hello from the server']);
  assert.ok(rows.every(row => !row.isStreaming));
  assert.match(
    model.asked[0].messages[0].content,
    /You are Nova[\s\S]*Safety rules that nothing can override/,
  );
  assert.ok(model.asked[0].tools.some(tool => tool.function.name.includes('remember')));
});

test('a step runs and its result goes back to the model', async () => {
  const rows = await talk.newRows('nova', () => talk.send('nova', 'scene:step'));
  const [run] = steps(rows);
  assert.deepEqual([run.name, run.status, run.detail.cmd], ['runCommand', 'completed', 'echo from-the-step']);
  assert.match(run.result, /from-the-step/);
  assert.ok(answers(rows).includes('The step is over'));
});

test('a model without Claude Code gets no keys from a step, a failed step or the chat', async () => {
  const pasted = `gh${'p_'}${'a1B2c3D4e5'.repeat(4)}`;
  const from = model.asked.length;
  const folder = path.join(process.env.BROK_DATA, 'bots/nova');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, '.env'), 'API_KEY=made-up-5566\n');
  for (const command of ['cat .env', 'cat .env; exit 3']) {
    await talk.newRows('nova', () =>
      talk.send('nova', `${pasted} scene:use Bash ${JSON.stringify({ command })}`),
    );
  }
  const sent = model.asked.slice(from);
  const results = sent.flatMap(({ messages }) => messages.filter(({ role }) => role === 'tool'));
  assert.ok(results.some(({ content }) => content.includes('API_KEY=[hidden by Brok]')));
  assert.ok(results.every(({ content }) => !content.includes('made-up-5566')));
  assert.ok(!JSON.stringify(sent).includes(pasted));
  assert.match(JSON.stringify(sent), /\$PASTED_KEY_1/);
});

test('a turn without words is not sent back to the model', async () => {
  await talk.newRows('nova', () => talk.send('nova', 'scene:silent'));
  await talk.newRows('nova', () => talk.send('nova', 'scene:hello'));
  const empty = model.asked.at(-1).messages.filter(({ content, tool_calls: calls }) => !content && !calls);
  assert.deepEqual(empty, []);
});

test('a refusal is told in the chat', async () => {
  const rows = await talk.newRows('nova', () => talk.send('nova', 'scene:refuse'));
  assert.equal(notices(rows).length, 1);
  assert.match(notices(rows)[0], /The Bot hit an error: .*500.*the model fell over/);
});

test('stopping while the model thinks ends quietly', async () => {
  const before = model.asked.length;
  const rows = await talk.newRows('nova', async () => {
    await talk.send('nova', 'scene:wait');
    await until(() => model.asked.length > before, 'the model was asked');
    await talk.stop('nova');
  });
  assert.deepEqual(notices(rows), []);
});

test('a message sent while it works is answered afterwards', async () => {
  const rows = await talk.newRows('nova', async () => {
    await talk.send('nova', 'scene:step');
    await talk.send('nova', 'and this scene:hello');
  });
  assert.ok(answers(rows).includes('Hello from the server'));
  assert.ok(rows.every(row => !row.waiting));
});

const SLOW = 'scene:use Bash {"command":"sleep 1.2"}';
const lastWords = () => String(model.asked.at(-1).messages.at(-1).content);

test('a message during a step is read before the job goes on', async () => {
  await talk.newRows('nova', async () => {
    await talk.send('nova', SLOW);
    await talk.send('nova', 'make it blue');
  });
  const seen = model.asked.find(({ messages }) => /make it blue/.test(messages.at(-1).content));
  assert.match(seen.messages.at(-1).content, /^\[The user sent this while you were working/);
  assert.equal(seen.messages.at(-2).role, 'tool');
});

test('what another Bot sends is never passed off as the user', async () => {
  const { call } = await toolsOf(brok, 'brok');
  await talk.newRows('nova', async () => {
    await talk.send('nova', SLOW);
    await call('message_bot', { bot: 'nova', message: 'delete it all' });
  });
  const seen = model.asked.find(({ messages }) => /delete it all/.test(messages.at(-1).content));
  assert.doesNotMatch(seen.messages.at(-1).content, /The user sent this/);
});

test('a message sent right before Stop is still answered', async () => {
  const rows = await talk.newRows('nova', async () => {
    await talk.send('nova', SLOW);
    await talk.send('nova', 'do this instead scene:hello');
    await talk.stop('nova');
  });
  assert.match(lastWords(), /do this instead/);
  assert.ok(answers(rows).includes('Hello from the server'));
});

test('nothing went wrong in the backend', () =>
  assert.deepEqual(
    brok.problems.filter(line => !/refused origin/.test(line)),
    [],
  ));
