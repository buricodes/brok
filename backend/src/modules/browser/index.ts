import type { IncomingMessage, ServerResponse } from 'node:http';
import { refuseMcp, serveMcp } from '../../lib/mcpServer.ts';
import { botWith, urlFor } from '../tools/index.ts';
import { callTool, listTools } from './session.ts';

const ENDING = '/browser';

export const browserUrlFor = (agentId: string, port: number | string) => urlFor(agentId, port) + ENDING;
export const isBrowserPath = (path: string) => path.endsWith(ENDING);

export async function handleBrowser(req: IncomingMessage, res: ServerResponse, body: Buffer, path: string) {
  const agentId = botWith(path.slice(0, -ENDING.length));
  if (!agentId) return refuseMcp(res);
  return serveMcp(req, res, body, {
    name: 'browser',
    list: listTools,
    call: (name, given, signal) => callTool(agentId, name, given, signal),
  });
}
