import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useSandbox } from '../helpers/sandbox.mjs';
import { ends, says, startFakeAnthropic, starts, thinks, uses } from '../helpers/fake-anthropic.mjs';

const sandbox = useSandbox({ BROK_RUN_MS: '3000', BROK_WATCH_LOCAL: '1' });
const { PROVIDERS, complete, heal, listModels, step, turn } =
  await import('../../backend/src/modules/models/index.ts');
const CUT = 'This step was interrupted (Brok restarted or the step was stopped) and has no result.';
const PICTURE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
let claude;

before(async () => {
  claude = await startFakeAnthropic(9700);
  PROVIDERS.anthropic.base = claude.url;
  PROVIDERS.openai.base = claude.url;
});
after(() => claude.stop());
beforeEach(() => claude.asked.splice(0));

const ANTHROPIC = { apiProvider: 'anthropic', apiModel: 'claude-haiku-5-5', apiKey: 'made-up' };
const OPENAI = { apiProvider: 'openai', apiModel: 'some-model', apiKey: 'made-up' };
function talk(history = [], more = {}) {
  const seen = [];
  return {
    seen,
    system: 'You are Nova',
    history,
    cwd: sandbox.folder,
    env: {},
    signal: new AbortController().signal,
    brain: ANTHROPIC,
    brokTools: [{ name: 'remember', description: 'Keeps a fact', inputSchema: { type: 'object' } }],
    callBrok: async (name, input) => `${name} got ${JSON.stringify(input)}`,
    approve: async tool =>
      tool === 'Write' ? { behavior: 'deny', message: 'Not now' } : { behavior: 'allow' },
    onText: part => seen.push(['text', part]),
    onTextEnd: () => seen.push(['end']),
    onTool: (name, input) => seen.push(['tool', name, input]) && `row ${name}`,
    onToolDone: (handle, worked, result) => seen.push(['done', handle, worked, result]),
    onUsage: (model, usage) => seen.push(['usage', model, usage]),
    ...more,
  };
}
const toolUse = id => ({ type: 'tool_use', id, name: 'Bash', input: {} });
const result = (id, content) => ({ type: 'tool_result', tool_use_id: id, content });
const missing = id => ({ ...result(id, CUT), is_error: true });

test('a healthy history stays as it is', () => {
  const history = [
    { role: 'user', content: 'Hello' },
    { role: 'assistant', content: [toolUse('a')] },
    { role: 'user', content: [result('a', 'done')] },
    { role: 'assistant', content: 'Bye' },
  ];
  const before = structuredClone(history);
  assert.equal(heal(history), history);
  assert.deepEqual(history, before);
});

test('a step without a result gets one that says it was cut off', () => {
  const history = [{ role: 'assistant', content: [toolUse('a'), toolUse('b')] }];
  assert.deepEqual(heal(history).at(-1), { role: 'user', content: [missing('a'), missing('b')] });
  const between = [
    { role: 'assistant', content: [toolUse('a')] },
    { role: 'user', content: 'Are you there?' },
  ];
  assert.deepEqual(heal(between), [
    { role: 'assistant', content: [toolUse('a')] },
    { role: 'user', content: [missing('a')] },
    { role: 'user', content: 'Are you there?' },
  ]);
});

test('results spread over messages become one message, each step once, the real result wins', () => {
  const text = { type: 'text', text: 'and this' };
  const history = [
    { role: 'assistant', content: [toolUse('a'), toolUse('b')] },
    { role: 'user', content: [missing('a'), text] },
    { role: 'user', content: [result('b', 'first'), result('b', 'second'), result('stranger', 'x')] },
    { role: 'user', content: [result('a', 'real')] },
    { role: 'user', content: 'Next' },
  ];
  heal(history);
  assert.deepEqual(history.slice(1), [
    { role: 'user', content: [result('a', 'real'), result('b', 'first'), text] },
    { role: 'user', content: 'Next' },
  ]);
});

test('the other format is completed too', () => {
  const calls = ['a', 'b'].map(id => ({ id, type: 'function', function: { name: 'Bash', arguments: '{}' } }));
  const history = [
    { role: 'assistant', content: null, tool_calls: calls },
    { role: 'tool', tool_call_id: 'b', content: 'done' },
    { role: 'user', content: 'Next' },
  ];
  heal(history);
  assert.deepEqual(history.slice(1), [
    { role: 'tool', tool_call_id: 'b', content: 'done' },
    { role: 'tool', tool_call_id: 'a', content: CUT },
    { role: 'user', content: 'Next' },
  ]);
});

test('a turn keeps thoughts while it runs, gives every step one result and forgets the thoughts after', async () => {
  claude.replyWith(
    [
      starts(),
      ...thinks(0, 'Let me look', 'signed'),
      ...says(1, 'Looking'),
      ...uses(2, 'one', 'Bash', { command: 'echo hi there' }),
      ...uses(3, 'two', 'brok_remember', { text: 'tea' }),
      ...uses(4, 'three', 'Write', { file_path: 'no.txt', content: 'x' }),
      ...uses(5, 'four', 'Nothing', {}),
      ends(7),
    ],
    [starts(), ...says(0, 'All done'), ends(3)],
  );
  const about = talk();
  assert.equal(await turn('Look around', about), 'All done');
  const [first, second] = claude.asked;
  assert.equal(first.headers['x-api-key'], 'made-up');
  assert.equal(first.headers['anthropic-version'], '2023-06-01');
  assert.deepEqual(
    [first.model, first.max_tokens, first.stream, first.system],
    ['claude-haiku-5-5', 8192, true, 'You are Nova'],
  );
  assert.deepEqual(
    first.tools.map(tool => tool.name),
    ['Bash', 'Read', 'Write', 'Edit', 'WebFetch', 'brok_remember'],
  );
  assert.deepEqual(second.messages[1].content, [
    { type: 'thinking', thinking: 'Let me look', signature: 'signed' },
    { type: 'text', text: 'Looking' },
    { type: 'tool_use', id: 'one', name: 'Bash', input: { command: 'echo hi there' } },
    { type: 'tool_use', id: 'two', name: 'brok_remember', input: { text: 'tea' } },
    { type: 'tool_use', id: 'three', name: 'Write', input: { file_path: 'no.txt', content: 'x' } },
    { type: 'tool_use', id: 'four', name: 'Nothing', input: {} },
  ]);
  assert.deepEqual(second.messages[2], {
    role: 'user',
    content: [
      { ...result('one', 'hi there\n\n[exit 0]'), is_error: false },
      { ...result('two', 'remember got {"text":"tea"}'), is_error: false },
      { ...result('three', 'Error: Not now'), is_error: true },
      { ...result('four', 'Error: No such tool'), is_error: true },
    ],
  });
  assert.ok(!JSON.stringify(about.history).includes('thinking'));
  assert.deepEqual(about.history.at(-1), {
    role: 'assistant',
    content: [{ type: 'text', text: 'All done' }],
  });
  assert.deepEqual(about.seen.slice(0, 7), [
    ['usage', 'claude-haiku-5-5', { input_tokens: 10 }],
    ['text', 'Looking'],
    ['usage', 'claude-haiku-5-5', { output_tokens: 7 }],
    ['end'],
    ['tool', 'Bash', { command: 'echo hi there' }],
    ['done', 'row Bash', true, 'hi there\n\n[exit 0]'],
    ['tool', 'remember', { text: 'tea' }],
  ]);
});

test('thoughts left from before are taken out, and a message of only thoughts disappears', async () => {
  const history = [
    { role: 'user', content: 'Hello' },
    { role: 'assistant', content: [{ type: 'thinking', thinking: 'Hm', signature: 's' }] },
    {
      role: 'assistant',
      content: [
        { type: 'redacted_thinking', data: 'x' },
        { type: 'text', text: 'Hi' },
      ],
    },
  ];
  claude.replyWith([starts(), ...says(0, 'Yes'), ends()]);
  await turn('More', talk(history));
  assert.deepEqual(claude.asked[0].messages, [
    { role: 'user', content: 'Hello' },
    { role: 'assistant', content: [{ type: 'text', text: 'Hi' }] },
    { role: 'user', content: 'More' },
  ]);
});

test('a picture is sent once and only remembered as a line', async () => {
  const file = path.join(sandbox.folder, 'dot.png');
  fs.writeFileSync(file, PICTURE);
  const about = talk([], { callBrok: async () => `Here it is [[image:${file}]]` });
  claude.replyWith(
    [starts(), ...uses(0, 'one', 'brok_remember', {}), ends()],
    [starts(), ...says(0, 'Nice'), ends()],
  );
  await turn(`Look\n\nAttached files: ${file}`, about);
  assert.equal(claude.asked[0].messages[0].content[1].type, 'image');
  assert.deepEqual(
    claude.asked[1].messages[2].content[0].content.map(block => block.type),
    ['text', 'image'],
  );
  const placeholder = { type: 'text', text: '[an image was shown here earlier]' };
  assert.deepEqual(about.history[0].content[1], placeholder);
  assert.deepEqual(about.history[2].content[0].content, [{ type: 'text', text: 'Here it is' }, placeholder]);
});

test('bigger models get more room and little effort, and lose both on the stand in', async () => {
  const about = talk([], { brain: { ...ANTHROPIC, apiModel: 'claude-opus-5-6' } });
  claude.replyWith({ status: 529, text: 'busy' }, [starts(), ...says(0, 'Here'), ends()]);
  assert.equal(await turn('Hello', about), 'Here');
  const [first, second] = claude.asked;
  assert.deepEqual([first.max_tokens, first.output_config], [32000, { effort: 'low' }]);
  assert.deepEqual(
    [second.model, second.max_tokens, second.output_config],
    ['claude-haiku-5-5', 8192, undefined],
  );
});

test('Haiku is replaced by Sonnet, and other mistakes are not tried twice', async () => {
  claude.replyWith({ status: 404, text: 'no such model' }, [starts(), ...says(0, 'Here'), ends()]);
  await turn('Hello', talk());
  assert.equal(claude.asked[1].model, 'claude-sonnet-5-5');
  claude.replyWith({ status: 404, text: 'lost' });
  await assert.rejects(turn('Hello', talk()), { message: 'Anthropic 404: lost' });
  claude.replyWith({ status: 401, text: 'bad key' });
  await assert.rejects(turn('Hello', talk()), { message: 'Anthropic 401: bad key' });
});

test('a refusal by the model is told', async () => {
  claude.replyWith([starts(), ...says(0, 'I'), ends(1, 'refusal')]);
  const about = talk();
  await assert.rejects(turn('Hello', about), /The model declined this one/);
  assert.deepEqual(about.history, [{ role: 'user', content: 'Hello' }]);
});

test('a turn needs a model and a key', async () => {
  const wants = /Pick a provider, paste a key and choose a model/;
  await assert.rejects(turn('Hello', talk([], { brain: { ...ANTHROPIC, apiKey: '' } })), wants);
  await assert.rejects(turn('Hello', talk([], { brain: { ...ANTHROPIC, apiModel: '' } })), wants);
});

test('the other format runs a turn with steps', async () => {
  const call = (index, more) => ({ choices: [{ delta: { tool_calls: [{ index, ...more }] } }] });
  const events = [
    { choices: [{ delta: { content: 'Look' } }] },
    call(0, { id: 'one', function: { name: 'Ba', arguments: '{"com' } }),
    call(0, { function: { name: 'sh', arguments: 'mand":"echo hi"}' } }),
    call(1, { id: 'two', function: { name: 'brok_remember', arguments: 'broken' } }),
  ];
  claude.replyWith(events, [{ choices: [{ delta: { content: 'Done' } }] }]);
  const about = talk([], { brain: OPENAI });
  assert.equal(await turn('Go', about), 'Done');
  assert.equal(claude.asked[0].headers.authorization, 'Bearer made-up');
  assert.deepEqual(claude.asked[0].messages[0], { role: 'system', content: 'You are Nova' });
  assert.deepEqual(about.history, [
    { role: 'user', content: 'Go' },
    {
      role: 'assistant',
      content: 'Look',
      tool_calls: [
        { id: 'one', type: 'function', function: { name: 'Bash', arguments: '{"command":"echo hi"}' } },
        { id: 'two', type: 'function', function: { name: 'brok_remember', arguments: '{}' } },
      ],
    },
    { role: 'tool', tool_call_id: 'one', content: 'hi\n\n[exit 0]' },
    { role: 'tool', tool_call_id: 'two', content: 'remember got {}' },
    { role: 'assistant', content: 'Done' },
  ]);
});

test('one step leaves thoughts out unless they are kept', async () => {
  claude.replyWith([starts(), ...thinks(0, 'Hm', 's'), ...uses(1, 'one', 'tap', { n: 1 }), ends()]);
  const about = talk([{ role: 'user', content: 'Tap' }], { request: { max_tokens: 1 } });
  const answer = await step(about, [{ name: 'tap', description: '', inputSchema: {} }]);
  assert.deepEqual(answer, { text: '', calls: [{ id: 'one', name: 'tap', args: { n: 1 } }] });
  assert.equal(claude.asked[0].max_tokens, 1);
  assert.deepEqual(about.history.at(-1).content, [
    { type: 'tool_use', id: 'one', name: 'tap', input: { n: 1 } },
  ]);
});

test('files are read, written and changed inside the folder of the Bot', async () => {
  const allowed = { approve: async () => ({ behavior: 'allow' }) };
  const run = async (name, input) => {
    claude.replyWith(
      [starts(), ...uses(0, 'one', name, input), ends()],
      [starts(), ...says(0, 'ok'), ends()],
    );
    const about = talk([], allowed);
    await turn('Go', about);
    return about.history[2].content[0].content;
  };
  const file = path.join(sandbox.folder, 'deep/note.txt');
  assert.equal(await run('Write', { file_path: 'deep/note.txt', content: 'one two' }), `Wrote ${file}`);
  const change = { file_path: file, old_string: 'two', new_string: 'three' };
  assert.equal(await run('Edit', change), `Edited ${file}`);
  assert.equal(await run('Read', { file_path: 'deep/note.txt' }), 'one three');
  assert.equal(await run('Edit', change), 'Error: old_string not found');
});

test('a command that never ends is stopped with everything it started', async () => {
  const mark = path.join(sandbox.folder, 'survived');
  claude.replyWith(
    [starts(), ...uses(0, 'one', 'Bash', { command: `echo begun; (sleep 4; touch ${mark}) | cat` }), ends()],
    [starts(), ...says(0, 'ok'), ends()],
  );
  const about = talk();
  await turn('Go', about);
  assert.match(about.history[2].content[0].content, /^begun\n\n\[stopped after 0 minutes because/);
  await new Promise(resolve => setTimeout(resolve, 1800));
  assert.equal(fs.existsSync(mark), false);
});

test('what a web page says goes past the guard before the model reads it', async () => {
  claude.replyWith(
    [starts(), ...uses(0, 'one', 'WebFetch', { url: `${claude.url}/page` }), ends()],
    { status: 200, text: '<script>bad()</script><p>Hello   <b>there</b></p>' },
    [starts(), ...says(0, 'ok'), ends()],
  );
  const about = talk([], { guard: (tool, input, said) => `${tool} checked ${said}` });
  await turn('Go', about);
  assert.equal(about.history[2].content[0].content, 'WebFetch checked [200]\n Hello there');
});

test('a turn that was stopped asks nothing', async () => {
  const about = talk([], { signal: AbortSignal.abort() });
  assert.equal(await turn('Go', about), undefined);
  assert.equal(claude.asked.length, 0);
});

test('models are listed and a short question is answered', async () => {
  claude.replyWith({ json: { data: [{ id: 'models/b' }, { id: 'a' }] } });
  assert.deepEqual(await listModels({ provider: 'anthropic', key: 'made-up' }), ['a', 'b']);
  claude.replyWith({ status: 401, text: 'no' });
  await assert.rejects(listModels({ provider: 'custom', baseUrl: `${claude.url}/` }), {
    message: 'Custom (OpenAI-compatible) said 401: no',
  });
  const Config = await import('../../backend/src/config/config.ts');
  Config.set(ANTHROPIC);
  claude.replyWith({ json: { content: [{ text: 'Yes' }, { text: '!' }] } });
  assert.equal(await complete('Is it safe?'), 'Yes!');
  assert.deepEqual(claude.asked.at(-1).thinking, { type: 'disabled' });
  Config.set(OPENAI);
  claude.replyWith({ json: { choices: [{ message: { content: 'No' } }] } });
  assert.equal(await complete('Is it safe?'), 'No');
});
