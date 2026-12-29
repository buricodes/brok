#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const folder = process.env.FAKE_PLAN;
const write = entry => fs.appendFileSync(path.join(folder, 'heard.jsonl'), `${JSON.stringify(entry)}\n`);
const say = event => process.stdout.write(`${JSON.stringify(event)}\n`);
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const secrets = Object.keys(process.env).filter(name => name.startsWith('ANTHROPIC_'));
write({ pid: process.pid, began: process.argv.slice(2), secrets });

for await (const line of readline.createInterface({ input: process.stdin })) {
  const { content } = JSON.parse(line).message;
  const file = path.join(folder, 'replies.json');
  const [reply = { result: '{"done":true,"report":"All done."}' }, ...rest] = JSON.parse(
    fs.readFileSync(file, 'utf8'),
  );
  fs.writeFileSync(file, JSON.stringify(rest));
  write({ pid: process.pid, content });
  for (const part of reply.parts || [reply.result]) {
    if (part.wait) await pause(part.wait);
    if (part.die) process.exit(1);
    if (typeof part !== 'string') continue;
    const delta = { type: 'text_delta', text: part };
    say({ type: 'stream_event', event: { type: 'content_block_delta', delta } });
  }
  const result = reply.result || reply.parts.filter(part => typeof part === 'string').join('');
  const usage = { input_tokens: reply.tokens || 10, output_tokens: 5 };
  say({ type: 'result', is_error: !!reply.failed, result, usage });
}
