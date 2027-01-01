import type { IncomingMessage, ServerResponse } from 'node:http';
import { refuseMcp, serveMcp, type McpTools } from '../../lib/mcpServer.ts';
import { Vision } from '../computers/index.ts';
import { botWith } from './addresses.ts';
import { keepAtHand } from './atHand.ts';
import { answerOf } from './callTool.ts';
import { findTool, offered } from './offered.ts';

function contentOf(answer: string) {
  const { text, files } = Vision.splitImages(answer);
  const pictures = files.map(file => {
    const { data, mediaType } = Vision.imageData(file);
    return { type: 'image', data, mimeType: mediaType };
  });
  return [{ type: 'text', text: text || 'Done.' }, ...pictures];
}

const toolsFor = (agentId: string): McpTools => ({
  name: 'brok',
  list: () =>
    keepAtHand(
      agentId,
      offered().map(({ run, ...tool }) => tool),
    ),
  async call(name, given) {
    const tool = findTool(name);
    return tool ? { content: contentOf(await answerOf(tool, agentId, given)) } : null;
  },
});

export async function handleMcp(req: IncomingMessage, res: ServerResponse, body: Buffer, token: string) {
  const agentId = botWith(token);
  return agentId ? serveMcp(req, res, body, toolsFor(agentId)) : refuseMcp(res);
}
