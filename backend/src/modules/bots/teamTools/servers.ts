import * as Plugins from '../../plugins/index.ts';
import type { BotTool } from '../../tools/index.ts';
import { findBot } from '../repository.ts';
import { onlyLead } from './shared.ts';
import { text } from '../../../lib/toolInput.ts';

async function askForKeys(agentId: string, server: string | undefined, names: string[]) {
  const { Forms } = await import('../../approvals/index.ts');
  let values: Record<string, string> = {};
  const form = {
    title: `Keys for ${server}`,
    instruction: 'These stay on this Mac and are only passed to that server.',
    fields: names.map(name => ({ id: name, label: name, type: 'password', required: true })),
  };
  await Forms.ask(agentId, form, {
    onValues: given => {
      values = given as Record<string, string>;
    },
  });
  return values;
}

async function isWanted(agentId: string, server: string) {
  const { askFirst } = await import('../../approvals/index.ts');
  const found = Plugins.describe(server);
  const names = found.map(({ name }) => name).join(', ');
  return askFirst(agentId, {
    command: found.map(({ name, does }) => `${name}: ${does}`).join('\n'),
    summary: `Add ${names} to your Bots`,
    reason: `I want to add ${names}. It starts by itself with every Bot and can do whatever that program can, so only say yes if you trust it.`,
    said: `I need your okay to add ${names} for the Bots. Only say yes if you trust it.`,
  });
}

async function addServer({ server, bots }: { server: string; bots?: string[] }, agentId: string) {
  if (!(await isWanted(agentId, server))) return 'The user said no. Nothing was added. Do not try again.';
  let result = Plugins.add(server);
  if (result.needs) {
    const values = await askForKeys(agentId, result.name, result.needs);
    result = Plugins.add(server, values);
    if (result.needs) return `Still missing ${result.needs.join(', ')}. Nothing was added.`;
  }
  if (bots?.length)
    for (const name of result.added)
      Plugins.setServer(name, { bots: bots.flatMap(wanted => findBot(wanted)?.id || []) });
  return `Added ${result.added.join(', ')}. The Bots get these tools from their next turn; each new tool asks for approval the first time as usual.`;
}

export const addMcpServer: BotTool = {
  name: 'add_mcp_server',
  description:
    'Give the Bots tools from an MCP server the user trusts. Pass what the user gave you: a link, a "claude mcp add ..." or "claude mcp add-json ..." command, an npx, uvx or docker run line, or an mcpServers JSON block. If keys are missing, it asks the user for them in a secure box (never ask for keys in chat). Every Bot gets it from its next turn unless bots is given. Only Brok can do this, and only when the user asks.',
  inputSchema: {
    type: 'object',
    required: ['server'],
    properties: {
      server: text('The pasted link, command or JSON'),
      bots: {
        type: 'array',
        items: { type: 'string' },
        description: 'Optional Bot names or ids that get it; leave out for all',
      },
    },
  },
  run: onlyLead(addServer),
};
