import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { useSandbox } from '../helpers/sandbox.mjs';

const box = useSandbox({ BROK_BROWSER_PORT: '1' });
box.writeDatabase({ agents: { nova: { id: 'nova', name: 'Nova', kind: 1 } }, settings: {} });

let answers = true;
let killed = 0;
const TOOLS = [{ name: 'browser_click' }];
mock.method(childProcess, 'spawn', () => {
  const child = Object.assign(new EventEmitter(), { stdin: new PassThrough(), stdout: new PassThrough() });
  child.kill = () => (killed += 1);
  child.stdin.on('data', data => {
    const { id, method } = JSON.parse(data);
    if (!id || !answers) return;
    const result =
      method === 'tools/list' ? { tools: TOOLS } : { content: [{ type: 'text', text: 'Pressed' }] };
    child.stdout.write(JSON.stringify({ id, result }) + '\n');
  });
  return child;
});
syncBuiltinESMExports();
const { callTool, close, listTools } = await import('../../backend/src/modules/browser/session.ts');
const { serveMcp } = await import('../../backend/src/lib/mcpServer.ts');

test('a browser that does not start is given up, and the next try works', async t => {
  await listTools();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  answers = false;
  const before = killed;
  const first = assert.rejects(callTool('nova', 'browser_click', {}), /took too long/);
  for (let turn = 0; turn < 20; turn++) await new Promise(setImmediate);
  t.mock.timers.tick(20_000);
  await first;
  assert.equal(killed, before + 1);
  answers = true;
  const { content } = await callTool('nova', 'browser_click', {});
  assert.equal(content[0].text, 'Pressed');
  close('nova');
});

test('a tool hears it when the one who asked is gone', async () => {
  let heard;
  const stopped = new Promise(resolve => (heard = resolve));
  const call = (name, given, signal) =>
    new Promise(() => signal.addEventListener('abort', () => heard(true)));
  const server = http.createServer(async (req, res) => {
    const body = Buffer.concat(await req.toArray());
    await serveMcp(req, res, body, { name: 'x', list: () => [], call });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const leaving = new AbortController();
  const asked = fetch(`http://127.0.0.1:${server.address().port}`, {
    method: 'POST',
    body: JSON.stringify({ id: 1, method: 'tools/call', params: { name: 'slow' } }),
    signal: leaving.signal,
  });
  setTimeout(() => leaving.abort(), 100);
  await assert.rejects(asked);
  assert.equal(await stopped, true);
  server.close();
});
