#!/usr/bin/env node
import fs from 'node:fs';
import readline from 'node:readline';
import { spawn } from 'node:child_process';

const say = event => process.stdout.write(JSON.stringify(event) + '\n');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const typed = process.argv.slice(2);
const IN_A_FILE = ['--mcp-config', '--append-system-prompt-file'];
const given = typed.map((word, at) =>
  IN_A_FILE.includes(typed[at - 1])
    ? fs.readFileSync(word, 'utf8')
    : word.replace(/-prompt-file$/, '-prompt'),
);
const resumed = given.includes('--resume') ? given[given.indexOf('--resume') + 1] : '';
const usage = { input_tokens: 10, output_tokens: 5 };
const model = 'claude-opus-5-6';
let steps = 0;

const note = entry => fs.appendFileSync(process.env.FAKE_CLAUDE_LOG, JSON.stringify(entry) + '\n');
note({ given, typed, secret: process.env.ANTHROPIC_API_KEY || '' });

function text(words) {
  for (const part of words.match(/.{1,6}/gs))
    say({
      type: 'stream_event',
      event: { type: 'content_block_delta', delta: { type: 'text_delta', text: part } },
    });
  say({ type: 'stream_event', event: { type: 'content_block_stop' } });
  say({ type: 'assistant', message: { content: [{ type: 'text', text: words }], usage } });
}
function startTool(name, input) {
  steps += 1;
  say({
    type: 'assistant',
    message: { content: [{ type: 'tool_use', id: `step${steps}`, name, input }], usage },
  });
  return `step${steps}`;
}
const endTool = (id, content, failed = false) =>
  say({
    type: 'user',
    message: { content: [{ type: 'tool_result', tool_use_id: id, content, is_error: failed }] },
  });
const result = (more = {}) =>
  say({
    type: 'result',
    subtype: 'success',
    is_error: false,
    result: 'done',
    total_cost_usd: 0.01,
    usage,
    ...more,
  });

const SCENES = {
  hello() {
    text('Hello from Nova');
    result();
  },
  async tools() {
    const read = startTool('Read', { file_path: '/tmp/notes.txt' });
    await pause(30);
    endTool(read, 'the notes');
    endTool(startTool('Bash', { command: 'false', description: 'Fail on purpose' }), 'it broke', true);
    text('Both steps are over');
    result();
  },
  async slow() {
    const id = startTool('Bash', { command: 'sleep 1' });
    await pause(700);
    endTool(id, 'slept');
    text('The slow job is over');
    result();
  },
  server() {
    const serve = 'require("http").createServer((q, a) => a.end("up")).listen(19896, "127.0.0.1")';
    spawn(process.execPath, ['-e', serve], { stdio: 'ignore' });
    text('The website is up');
    result();
  },
  async build() {
    spawn('/bin/sleep', ['1'], { stdio: 'ignore' });
    text('The build is running');
    result();
    await pause(1100);
    text('The build is ready');
    result();
  },
  lingers() {
    text('Nearly gone');
    result();
    setTimeout(() => {}, 1200);
  },
  async edit(words) {
    const { url } = JSON.parse(given[given.indexOf('--mcp-config') + 1]).mcpServers.brok;
    const [, file, content] = /file:(\S+) as:(\S+)/.exec(words);
    const input = { file_path: file, old_string: 'a', new_string: 'b' };
    const id = startTool('Edit', input);
    const answer = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'approve', arguments: { tool_name: 'Edit', input } },
      }),
    });
    const { result: said } = await answer.json();
    const isAllowed = JSON.parse(said.content[0].text).behavior === 'allow';
    if (isAllowed) fs.writeFileSync(file, content);
    endTool(id, isAllowed ? 'edited' : 'denied', !isAllowed);
    text('The page is changed');
    result();
  },
  forever() {
    startTool('Bash', { command: 'sleep 600' });
  },
  stubborn() {
    startTool('Bash', { command: 'sleep 600' });
    process.removeAllListeners('SIGINT');
    process.on('SIGINT', () => {
      input.removeAllListeners('line');
      setTimeout(() => process.exit(130), 400);
    });
  },
  crash() {
    startTool('Bash', { command: 'boom' });
    process.stderr.write('first line\nout of memory\n');
    setTimeout(() => process.exit(3), 50);
  },
  problem: () => result({ is_error: true, subtype: 'error_during_execution', result: '' }),
  limit() {
    text("You've hit your weekly limit");
    result({ is_error: true, result: "You've hit your weekly limit" });
  },
  heavy() {
    text('That was a lot to read');
    const read = { ...usage, cache_read_input_tokens: 900_000 };
    say({ type: 'assistant', message: { content: [{ type: 'text', text: 'big' }], usage: read } });
    result();
  },
  handover() {
    text(`<handover>${'Nova was reading the news for Sam. '.repeat(20)}</handover>`);
    result();
  },
};

if (resumed.startsWith('lost')) {
  result({
    is_error: true,
    subtype: 'error_during_execution',
    result: '',
    errors: [`No conversation found with session ID: ${resumed}`],
  });
  process.exit(1);
}
process.on('SIGINT', () => process.exit(130));
if (given.includes('WebSearch,WebFetch')) {
  let task = '';
  for await (const part of process.stdin) task += part;
  startTool('WebSearch', { query: 'long tables near me' });
  await pause(/slowly/.test(task) ? 1500 : 150);
  if (/broken/.test(task)) result({ is_error: true, result: 'The web is closed.' });
  else {
    startTool('WebFetch', { url: 'https://www.linde.test/tables' });
    const link = /https?:\S+/.exec(task)?.[0] ?? 'https://linde.test';
    const things = JSON.stringify({ things: [{ name: 'Linde', link }] });
    result({ result: `Linde has **one long table**.\n\n\`\`\`json\n${things}\n\`\`\`` });
  }
  process.exit(0);
}
say({ type: 'system', subtype: 'init', session_id: resumed || `session-${process.pid}`, model });
const input = readline.createInterface({ input: process.stdin });
input.on('line', async line => {
  const message = JSON.parse(line);
  const words = String(message.message.content);
  note({ heard: words });
  say({ ...message, isReplay: true });
  const scene = /scene:(\w+)(?![\s\S]*scene:)/.exec(words)?.[1];
  await SCENES[scene || (/<handover>/.test(words) ? 'handover' : 'hello')](words);
});
