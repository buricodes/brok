import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { talkTo } from './talk.mjs';

export const FAKE_CLAUDE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fake-claude.mjs');

const startsIn = log =>
  fs
    .readFileSync(log, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line).given)
    .filter(given => given?.includes('--mcp-config'));

export async function toolsOf(brok, botId) {
  const talk = talkTo(brok);
  await talk.newRows(botId, () => talk.send(botId, 'scene:hello'));
  const given = startsIn(process.env.FAKE_CLAUDE_LOG).at(-1);
  const { url } = JSON.parse(given[given.indexOf('--mcp-config') + 1]).mcpServers.brok;
  let calls = 0;
  const ask = async (method, params) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++calls, method, params }),
    });
    return (await response.json()).result;
  };
  return {
    list: async () => (await ask('tools/list')).tools,
    call: async (name, input = {}) => {
      const { content } = await ask('tools/call', { name, arguments: input });
      return content[0].text;
    },
  };
}

export const withoutFence = said => said.replace(/^<(outside_content_\w+)>\n([\s\S]*)\n<\/\1>[\s\S]*$/, '$2');

export async function act(brok, name, input = {}) {
  const response = await brok.post(`/brok/app/${name}`, input);
  return response.json();
}

export const lastCard = async (brok, botId, type) => {
  const { rows } = await (await brok.get(`/brok/app/rows?agent=${botId}`)).json();
  return rows.findLast(row => row.b.message?.type === type)?.b;
};

export const saved = () =>
  JSON.parse(fs.readFileSync(path.join(process.env.BROK_DATA, 'brok-db.json'), 'utf8'));
