import type { IncomingMessage, ServerResponse } from 'node:http';

import { hideInside, hideSecrets } from './secrets/index.ts';

const VERSION = '2025-06-18';
const PARSE_ERROR = -32700;
const UNKNOWN_METHOD = -32601;
const UNKNOWN_TOOL = -32602;

export interface McpAnswer {
  content: { type: string; text?: string; data?: string; mimeType?: string }[];
  isError?: boolean;
}
export interface McpTools {
  name: string;
  list: () => unknown[] | Promise<unknown[]>;
  call: (name: string, given: Record<string, unknown>, signal: AbortSignal) => Promise<McpAnswer | null>;
}
interface RpcMessage {
  id?: string | number | null;
  method?: string;
  params?: { protocolVersion?: string; name?: string; arguments?: Record<string, unknown> };
}

function send(res: ServerResponse, answer: unknown, status = 200) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(answer));
}
function sendNothing(res: ServerResponse, status: number) {
  res.writeHead(status);
  res.end();
}

const failed = ({ id }: RpcMessage, code: number, message: string) => ({
  jsonrpc: '2.0',
  id,
  error: { code, message },
});
const worked = ({ id }: RpcMessage, result: unknown) => ({ jsonrpc: '2.0', id, result });

async function call(tools: McpTools, message: RpcMessage, signal: AbortSignal) {
  try {
    const answer = await tools.call(message.params?.name ?? '', message.params?.arguments ?? {}, signal);
    const isDecision = message.params?.name === 'approve';
    return answer
      ? worked(message, isDecision ? answer : hideInside(answer))
      : failed(message, UNKNOWN_TOOL, 'unknown tool');
  } catch (error) {
    const text = 'Error: ' + hideSecrets((error as Error).message);
    return worked(message, { content: [{ type: 'text', text }], isError: true });
  }
}

const welcome = (name: string, version?: string) => ({
  protocolVersion: version || VERSION,
  capabilities: { tools: {} },
  serverInfo: { name, version: '1.0.0' },
});
async function reply(tools: McpTools, message: RpcMessage, signal: AbortSignal) {
  if (message.id === undefined) return null;
  switch (message.method) {
    case 'initialize':
      return worked(message, welcome(tools.name, message.params?.protocolVersion));
    case 'ping':
      return worked(message, {});
    case 'tools/list':
      return worked(message, { tools: await tools.list() });
    case 'tools/call':
      return call(tools, message, signal);
    default:
      return failed(message, UNKNOWN_METHOD, 'method not found');
  }
}

function parsed(body: Buffer): RpcMessage | RpcMessage[] | undefined {
  try {
    return JSON.parse(body.toString() || '{}');
  } catch {
    return undefined;
  }
}

export const refuseMcp = (res: ServerResponse) => send(res, { error: 'unknown token' }, 404);

export async function serveMcp(req: IncomingMessage, res: ServerResponse, body: Buffer, tools: McpTools) {
  if (req.method === 'GET') return sendNothing(res, 405);
  const gone = new AbortController();
  res.on('close', () => gone.abort());
  const message = parsed(body);
  if (message === undefined)
    return send(res, { jsonrpc: '2.0', error: { code: PARSE_ERROR, message: 'parse error' } }, 400);
  if (Array.isArray(message)) {
    const answers = (await Promise.all(message.map(one => reply(tools, one, gone.signal)))).filter(Boolean);
    return answers.length ? send(res, answers) : sendNothing(res, 202);
  }
  const answer = await reply(tools, message, gone.signal);
  return answer ? send(res, answer) : sendNothing(res, 202);
}
