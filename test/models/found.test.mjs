import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useSandbox } from '../helpers/sandbox.mjs';
import { TEAM } from '../helpers/brok.mjs';
import { until } from '../helpers/talk.mjs';

const PROGRAM = path.join(path.dirname(fileURLToPath(import.meta.url)), '../helpers/fake-model-program.mjs');
const SERVED_PORT = 9964;
const sandbox = useSandbox({
  BROK_CLAUDE: '/usr/bin/false',
  BROK_OLLAMA: 'http://127.0.0.1:9',
  BROK_MODEL_REST_MS: '1500',
  BROK_MODEL_PORTS: String(SERVED_PORT),
});
const hub = path.join(sandbox.folder, 'hub');
const loose = path.join(sandbox.folder, 'loose');
const programs = path.join(sandbox.folder, 'programs');
const log = path.join(sandbox.folder, 'program.log');
Object.assign(process.env, {
  BROK_MODEL_FOLDERS: [hub, loose].join(path.delimiter),
  BROK_MODEL_PROGRAMS: programs,
  FAKE_MODEL_LOG: log,
});
sandbox.writeDatabase(TEAM);

const TEMPLATE = '{% if tools %}{{ tools }}{% endif %}{{ messages }}';
const big = (file, start = '') => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, start);
  fs.truncateSync(file, 4.84e9);
};
const write = (file, content) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
};
const number = (value, bytes) => {
  const buffer = Buffer.alloc(bytes);
  if (bytes === 8) buffer.writeBigUInt64LE(BigInt(value));
  else buffer.writeUInt32LE(value);
  return buffer;
};
const gguf = ({ template, named, room = 131_072 }) => {
  const words = (name, text) => [name, number(8, 4), number(Buffer.byteLength(text), 8), text];
  return Buffer.concat(
    [
      'GGUF',
      number(3, 4),
      ...['acme.context_length', number(4, 4), number(room, 4)],
      ...(named ? words('tokenizer.chat_template.tool_use', named) : []),
      ...(template ? words('tokenizer.chat_template', template) : []),
    ].map(part => Buffer.from(part)),
  );
};
const repository = (name, settings, weights = 'model.safetensors') => {
  const folder = path.join(hub, `models--Acme--${name}/snapshots/one`);
  big(path.join(folder, weights));
  write(path.join(folder, 'config.json'), JSON.stringify(settings));
  write(path.join(folder, 'chat_template.jinja'), TEMPLATE);
  return folder;
};
const addProgram = name => {
  fs.mkdirSync(programs, { recursive: true });
  fs.symlinkSync(PROGRAM, path.join(programs, name));
};

big(path.join(loose, 'maker/One-Q4.gguf'), gguf({ template: TEMPLATE }));
big(path.join(loose, 'maker/mmproj-F16.gguf'), gguf({}));
big(path.join(loose, 'small/Tiny-Room.gguf'), gguf({ template: TEMPLATE, room: 4096 }));
write(path.join(loose, 'pointer/Not-Here.gguf'), 'version https://git-lfs.github.com/spec/v1');
big(path.join(loose, 'half/Half-00001-of-00002.gguf'), gguf({ template: TEMPLATE }));
repository('Two', { library_name: 'fermion', max_position_embeddings: 131_072 }, 'two.weights');
repository('Strange', { max_position_embeddings: 131_072 }, 'strange.weights');
fs.rmSync(path.join(repository('Music', {}), 'chat_template.jinja'));
big(path.join(loose, 'split/Split-00001-of-00002.gguf'), gguf({ template: TEMPLATE }));
big(path.join(loose, 'split/Split-00002-of-00002.gguf'), gguf({}));
big(path.join(loose, 'named/Named.gguf'), gguf({ template: '{{ messages }}', named: TEMPLATE }));
big(path.join(loose, 'First/model.gguf'), gguf({ template: TEMPLATE }));
big(path.join(loose, 'Second/model.gguf'), gguf({ template: TEMPLATE }));
repository('Apple', { max_position_embeddings: 131_072 });
for (const name of ['llama-server', 'fermion', 'mlx_lm.server']) addProgram(name);

const Models = await import('../../backend/src/modules/models/index.ts');
const Tools = await import('../../backend/src/modules/tools/index.ts');
const { fitIn } = await import('../../backend/src/modules/models/talk/fitIn.ts');
const { Found } = Models;

const noted = () =>
  fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
const starts = () => noted().filter(line => line.started);
const isAlive = pid => {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
};
const choose = (model, provider = 'disk') => Models.choose('nova', { via: 'local', model, provider });
const wake = (id, signal = new AbortController().signal) => Found.wake({ id, source: 'disk', signal });
beforeEach(async () => {
  Found.rest();
  for (const name of Object.keys(process.env)) if (/^FAKE_MODEL_(?!LOG)/.test(name)) delete process.env[name];
  fs.rmSync(log, { force: true });
  await choose('one-q4');
});
after(() => Found.rest());

const ask = async (more = {}) => {
  const { brain, room } = await Models.resolve('nova');
  const said = [];
  await Models.turn('Hi', {
    brain,
    room,
    isSmall: true,
    system: 'Be kind',
    history: [],
    cwd: sandbox.folder,
    signal: new AbortController().signal,
    brokTools: Tools.toolSpecs(true),
    onText: part => said.push(part),
    onTextEnd: () => {},
    ...more,
  });
  return said.join('');
};

test('every model that can chat is shown, whoever made it, and nothing else', async () => {
  const { found } = await Models.state();
  const shown = Object.fromEntries(found.map(({ id, ready, tools, wants }) => [id, { ready, tools, wants }]));
  assert.deepEqual(shown, {
    'one-q4': { ready: true, tools: true, wants: '' },
    'tiny-room': { ready: true, tools: false, wants: '' },
    two: { ready: true, tools: true, wants: '' },
    split: { ready: true, tools: true, wants: '' },
    named: { ready: true, tools: true, wants: '' },
    'first-model': { ready: true, tools: true, wants: '' },
    'second-model': { ready: true, tools: true, wants: '' },
    ...(process.platform === 'darwin' && { apple: { ready: true, tools: true, wants: '' } }),
    strange: { ready: false, tools: true, wants: 'its own program' },
  });
  assert.equal(found[0].gb, 4.8);
});

test('a new model shows up by itself, and is gone when its files are', async () => {
  const file = path.join(loose, 'later/Brand-New.gguf');
  big(file, gguf({ template: TEMPLATE }));
  assert.ok(Found.usableOnDisk().includes('brand-new'));
  fs.rmSync(file);
  assert.ok(!Found.usableOnDisk().includes('brand-new'));
  await assert.rejects(choose('brand-new'), { message: /not on this computer/ });
});

test('it is only used when it is chosen, and only when a Bot can work with it', async () => {
  const run = await Models.resolve('nova');
  assert.deepEqual([run.kind, run.isSmall, run.brain.apiProvider], ['api', true, 'found']);
  assert.equal(starts().length, 0);
  await assert.rejects(choose('tiny-room'), { message: /cannot use tools/ });
  await assert.rejects(choose('strange'), { message: /cannot use tools/ });
  assert.deepEqual(Models.setPlanOut({ how: 'local', model: 'one-q4' }), { how: 'local', model: 'one-q4' });
});

test('without its program a model is still shown, with what it needs', async () => {
  fs.rmSync(path.join(programs, 'llama-server'));
  const model = (await Found.state(true)).find(({ id }) => id === 'one-q4');
  addProgram('llama-server');
  assert.deepEqual([model.ready, model.wants], [false, 'llama.cpp']);
});

test('it starts with the first question, once, and only listens to this computer', async () => {
  assert.deepEqual(await Promise.all([ask(), ask()]), ['Hello from one-q4', 'Hello from one-q4']);
  assert.equal(starts().length, 1);
  assert.match(starts()[0].started.join(' '), /One-Q4\.gguf .*--host 127\.0\.0\.1/);
  const { body } = noted().find(line => line.body);
  assert.ok(body.tools.length < 25);
  assert.ok(body.tools.some(tool => tool.function.name === 'brok_message_bot'));
});

test('another model takes over only after the first has finished its answer', async () => {
  const first = await wake('one-q4');
  const { pid } = starts()[0];
  await choose('two');
  const second = ask();
  await new Promise(resolve => setTimeout(resolve, 700));
  assert.ok(isAlive(pid));
  first.release();
  assert.equal(await second, 'Hello from two');
  assert.ok(!isAlive(pid));
  assert.match(starts()[1].started.join(' '), /^serve Acme\/Two /);
  assert.deepEqual([starts()[1].offline, starts()[1].hub], ['1', hub]);
});

test('Stop also ends the wait for another model', async () => {
  const first = await wake('one-q4');
  const stopper = new AbortController();
  const waiting = wake('two', stopper.signal);
  setTimeout(() => stopper.abort(), 100);
  await assert.rejects(waiting, { name: 'AbortError' });
  first.release();
  assert.equal(await ask(), 'Hello from one-q4');
});

test('it stops by itself after a while and comes back for the next question', async () => {
  await ask();
  const { pid } = starts()[0];
  await until(() => !Found.isAwake('one-q4') && !isAlive(pid), 'the model went to rest');
  assert.equal(await ask(), 'Hello from one-q4');
});

test('when it cannot start, the reason is told', async () => {
  process.env.FAKE_MODEL_BREAKS = '1';
  await assert.rejects(ask(), { message: /could not start\. Not enough memory for the weights/ });
});

test('a model server that is already running is found and used as it is', async () => {
  const server = http.createServer((request, response) => {
    if (request.url === '/v1/models')
      return response.end(
        '{"object":"list","data":[{"id":"served-one"},{"id":"one-q4"},{"id":"text-embedding-x"}]}',
      );
    response.end('data: {"choices":[{"delta":{"content":"Hello from the server"}}]}\n\ndata: [DONE]\n\n');
  });
  await new Promise(resolve => server.listen(SERVED_PORT, '127.0.0.1', resolve));
  try {
    const { found } = await Models.state();
    const served = found.filter(({ source }) => source !== 'disk').map(({ id }) => id);
    assert.ok(served.includes('served-one') && !served.includes('text-embedding-x'));
    await choose('served-one', String(SERVED_PORT));
    assert.equal(await ask(), 'Hello from the server');
    assert.equal(starts().length, 0);
    await choose('one-q4');
    assert.equal(await ask(), 'Hello from one-q4');
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test('Stop ends the loading of a model, and it does not stay in memory', async () => {
  process.env.FAKE_MODEL_LOADS_MS = '20000';
  const stopper = new AbortController();
  const waiting = wake('one-q4', stopper.signal);
  await until(() => starts().length, 'the model is loading');
  stopper.abort();
  await assert.rejects(waiting, { name: 'AbortError' });
  await until(() => !isAlive(starts()[0].pid), 'the model is gone');
});

test('two Bots on two models each finish their job before the other model loads', async () => {
  process.env.FAKE_MODEL_STEPS = '3';
  const allowed = { approve: async () => ({ behavior: 'allow' }), onTool: () => {}, onToolDone: () => {} };
  const first = ask(allowed);
  await until(() => starts().length, 'the first model is loading');
  await choose('two');
  assert.deepEqual(await Promise.all([first, ask(allowed)]), ['Hello from one-q4', 'Hello from two']);
  assert.equal(starts().length, 2);
});

test('a crash while answering says which model and why, and the next question works', async () => {
  process.env.FAKE_MODEL_CRASHES = '1';
  await assert.rejects(ask(), { message: 'one-q4 stopped while answering. out of memory' });
  delete process.env.FAKE_MODEL_CRASHES;
  assert.equal(await ask(), 'Hello from one-q4');
});

const result = (id, size = 8000) => ({ role: 'tool', tool_call_id: id, content: 'x'.repeat(size) });
const said = content => ({ role: 'assistant', content });
const asked = content => ({ role: 'user', content });
const sizeOf = history => JSON.stringify(history).length;

test('a long job leaves out old results, and keeps the task and what was not read yet', () => {
  const task = asked('THE TASK');
  const old = Array.from({ length: 10 }, (_, i) => result(`old${i}`));
  const fresh = [result('new1'), result('new2')];
  const history = [asked('Before'), said('Yes'), task, ...old, asked('and hurry'), said('On it'), ...fresh];
  fitIn(history, task, 60_000);
  assert.ok(sizeOf(history) <= 60_000);
  assert.equal(history[0], task);
  assert.match(history[1].content, /Left out/);
  for (const each of fresh) assert.equal(each.content.length, 8000);
});

test('many new results at once are each cut short, none is lost', () => {
  const task = asked('Read them all');
  const history = [task, said('Reading'), ...Array.from({ length: 7 }, (_, i) => result(`t${i}`))];
  fitIn(history, task, 30_000);
  assert.ok(sizeOf(history) <= 30_000);
  for (const each of history.slice(2)) assert.match(each.content, /^x{1000}.*Cut short/s);
});

test('a long chat drops its oldest messages and keeps the newest', () => {
  const history = Array.from({ length: 41 }, (_, i) => (i % 2 ? said : asked)(`${i} ${'y'.repeat(5000)}`));
  const task = history.at(-1);
  fitIn(history, task, 120_000);
  assert.ok(sizeOf(history) <= 60_000);
  assert.equal(history[0].role, 'user');
  assert.equal(history.at(-1), task);
});

test('a job on a model with little room is trimmed on the way', async () => {
  process.env.FAKE_MODEL_STEPS = '12';
  const allowed = { approve: async () => ({ behavior: 'allow' }), onTool: () => {}, onToolDone: () => {} };
  assert.equal(await ask({ ...allowed, room: 32_768 }), 'Hello from one-q4');
  const last = noted()
    .filter(line => line.body)
    .at(-1).body;
  assert.ok(JSON.stringify(last).length < 32_768 * 1.8);
  assert.ok(last.messages.some(({ content }) => content === 'Hi'));
});
