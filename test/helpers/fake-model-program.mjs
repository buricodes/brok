#!/usr/bin/env node
import fs from 'node:fs';
import http from 'node:http';

const asked = process.argv.slice(2);
const valueOf = name => (asked.includes(name) ? asked[asked.indexOf(name) + 1] : undefined);
const key = valueOf('--api-key') ?? process.env.LLAMA_API_KEY;
const note = line => fs.appendFileSync(process.env.FAKE_MODEL_LOG, `${JSON.stringify(line)}\n`);
note({
  started: asked.filter(word => word !== key),
  pid: process.pid,
  offline: process.env.HF_HUB_OFFLINE,
  hub: process.env.HF_HUB_CACHE,
});
if (process.env.FAKE_MODEL_BREAKS) {
  console.error('Not enough memory for the weights');
  process.exit(1);
}
const name = valueOf('--alias') ?? valueOf('--served-model-name') ?? valueOf('--model');
const BIG_READ = { name: 'Bash', arguments: '{"command":"head -c 7000 /dev/zero | tr \\\\0 x"}' };
const toolCall = { index: 0, id: 'call_1', function: BIG_READ };
let answered = 0;
const answer = { choices: [{ delta: { content: `Hello from ${name}` } }] };
const server = http.createServer((request, response) => {
  if (request.headers.authorization !== `Bearer ${key}`) return response.writeHead(401).end();
  if (request.url === '/v1/models') return response.end(JSON.stringify({ data: [{ id: name }] }));
  let body = '';
  request.on('data', data => (body += data));
  request.on('end', () => {
    note({ body: JSON.parse(body), model: name });
    if (process.env.FAKE_MODEL_CRASHES) {
      console.error('out of memory');
      process.exit(1);
    }
    if (answered++ < Number(process.env.FAKE_MODEL_STEPS ?? 0))
      return response.end(
        `data: ${JSON.stringify({ choices: [{ delta: { tool_calls: [toolCall] } }] })}\n\n`,
      );
    response.end(`data: ${JSON.stringify(answer)}\n\ndata: [DONE]\n\n`);
  });
});
setTimeout(
  () => server.listen(Number(valueOf('--port')), '127.0.0.1'),
  Number(process.env.FAKE_MODEL_LOADS_MS ?? 200),
);
