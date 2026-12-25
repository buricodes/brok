import type { IncomingMessage, ServerResponse } from 'node:http';
import { Vision } from '../computers/index.ts';
import { botWith } from './addresses.ts';
import { answerOf } from './callTool.ts';
import { findTool, offered } from './offered.ts';
import type { RpcMessage } from './types.ts';

const VERSION = '2025-06-18';
const PARSE_ERROR = -32700;
const UNKNOWN_METHOD = -32601;
const UNKNOWN_TOOL = -32602;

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

function contentOf(answer: string) {
  const { text, files } = Vision.splitImages(answer);
  const pictures = files.map(file => {
    const { data, mediaType } = Vision.imageData(file);
    return { type: 'image', data, mimeType: mediaType };
  });
  return [{ type: 'text', text: text || 'Done.' }, ...pictures];
}
async function call(agentId: string, message: RpcMessage) {
  const tool = findTool(message.params?.name);
  if (!tool) return failed(message, UNKNOWN_TOOL, 'unknown tool');
  try {
    return worked(message, { content: contentOf(await answerOf(tool, agentId, message.params!.arguments)) });
  } catch (error) {
    const text = 'Error: ' + (error as Error).message;
    return worked(message, { content: [{ type: 'text', text }], isError: true });
  }
}

const welcome = (version?: string) => ({
  protocolVersion: version || VERSION,
  capabilities: { tools: {} },
  serverInfo: { name: 'brok', version: '1.0.0' },
});
async function reply(agentId: string, message: RpcMessage) {
  if (message.id === undefined) return null;
  switch (message.method) {
    case 'initialize':
      return worked(message, welcome(message.params?.protocolVersion));
    case 'ping':
      return worked(message, {});
    case 'tools/list':
      return worked(message, { tools: offered().map(({ run, ...tool }) => tool) });
    case 'tools/call':
      return call(agentId, message);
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

export async function handleMcp(req: IncomingMessage, res: ServerResponse, body: Buffer, token: string) {
  const agentId = botWith(token);
  if (!agentId) return send(res, { error: 'unknown token' }, 404);
  if (req.method === 'GET') return sendNothing(res, 405);
  const message = parsed(body);
  if (message === undefined)
    return send(res, { jsonrpc: '2.0', error: { code: PARSE_ERROR, message: 'parse error' } }, 400);
  if (Array.isArray(message)) {
    const answers = (await Promise.all(message.map(one => reply(agentId, one)))).filter(Boolean);
    return answers.length ? send(res, answers) : sendNothing(res, 202);
  }
  const answer = await reply(agentId, message);
  return answer ? send(res, answer) : sendNothing(res, 202);
}
