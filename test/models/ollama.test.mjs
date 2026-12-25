import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { useSandbox } from '../helpers/sandbox.mjs';
import { openModel, startFakeOllama } from '../helpers/fake-ollama.mjs';
import { until } from '../helpers/talk.mjs';

useSandbox({ BROK_OLLAMA: 'http://127.0.0.1:9703' });
const { Ollama } = await import('../../backend/src/modules/models/index.ts');
const { machine } = await import('../../backend/src/config/config.ts');
let ollama;
before(async () => (ollama = await startFakeOllama(9703)));
after(() => ollama.stop());
const pulled = async () => (await Ollama.state()).pull;

test('models are looked up, and Brok keeps its own copies to itself', async () => {
  ollama.state.models = [
    openModel('gpt-oss:20b', 13.8e9, ['completion', 'tools']),
    openModel('brok-gpt-oss-20b', 13.8e9, ['completion', 'tools']),
    openModel('mine:7b', 4.36e9),
    openModel('reader:1b', 1e9, ['embedding']),
  ];
  const seen = await Ollama.look(true);
  assert.deepEqual([seen.running, seen.version], [true, '1.2.3']);
  assert.deepEqual(seen.models, [
    { id: 'gpt-oss:20b', gb: 13.8, tools: true, thinks: true },
    { id: 'mine:7b', gb: 4.4, tools: true, thinks: true },
    { id: 'reader:1b', gb: 1, tools: false, thinks: false },
  ]);
  assert.equal(Ollama.last(), seen);
  assert.equal(await Ollama.look(), seen);
});

test('the page lists known models first and then what else is there', async () => {
  const { models, memGB, pull } = await Ollama.state();
  assert.deepEqual(
    models.map(model => [model.id, model.ready]),
    [
      ['gpt-oss:20b', true],
      ['qwen3:30b', false],
      ['qwen3:8b', false],
      ['qwen3-coder:30b', false],
      ['gpt-oss:120b', false],
      ['mine:7b', true],
    ],
  );
  assert.deepEqual(models.at(-1), {
    id: 'mine:7b',
    gb: 4.4,
    need: 7,
    note: 'Already on this computer',
    ready: true,
    tools: true,
  });
  assert.deepEqual([memGB, pull], [machine().memGB, null]);
});

test('a download adds up its parts and can be stopped', async () => {
  assert.throws(() => Ollama.download('no; spaces'), { message: 'That is not a model name.' });
  ollama.state.holdsPull = true;
  ollama.state.pull = [
    { status: 'pulling manifest' },
    { digest: 'a', total: 100, completed: 40 },
    { digest: 'b', total: 50 },
    { digest: 'a', total: 100, completed: 90 },
  ];
  assert.deepEqual(Ollama.download('qwen3:8b'), { ok: true });
  const pull = await until(async () => {
    const now = await pulled();
    return now.done === 90 && now;
  }, 'the download moved on');
  assert.deepEqual(pull, { id: 'qwen3:8b', done: 90, total: 150, speed: 0, error: '' });
  assert.throws(() => Ollama.download('qwen3:30b'), { message: /qwen3:8b is still downloading/ });
  Ollama.stopDownload();
  assert.equal(await pulled(), null);
});

test('a finished download disappears, a failed one says why and may start again', async () => {
  ollama.state.holdsPull = false;
  ollama.state.pull = [{ digest: 'a', total: 1, completed: 1 }];
  Ollama.download('qwen3:8b');
  await until(async () => !(await pulled()), 'the download ended');
  ollama.state.pull = [{ error: 'disk is full' }];
  Ollama.download('qwen3:8b');
  await until(async () => (await pulled())?.error, 'the download failed');
  assert.equal((await pulled()).error, 'disk is full');
  Ollama.download('qwen3:30b');
  assert.equal((await pulled()).id, 'qwen3:30b');
  Ollama.stopDownload();
});

test('without Ollama nothing is listed as ready', async () => {
  ollama.state.isDown = true;
  const seen = await Ollama.look(true);
  assert.deepEqual([seen.running, seen.version, seen.models], [false, '', []]);
  await assert.rejects(Ollama.withRoom('other:1b'), { message: 'Ollama said 500: down' });
});
