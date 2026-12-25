import fs from 'node:fs';
import type { ServerResponse } from 'node:http';
import { inBackend } from './backendFolder.ts';

export type Handler<Request = never> = (request: Request, about: { signal: AbortSignal | null }) => unknown;

const logFile = fs.createWriteStream(process.env.BROK_LOG || inBackend('calls.log'), { flags: 'a' });
const handlers = new Map<string, Handler>();

export const PORT = Number(process.env.BROK_PORT || 8799);
export const USER = { sub: 'user_brok_local', email: 'me@brok.local', name: 'Me' };

export const log = (...parts: unknown[]) => logFile.write(parts.join(' ') + '\n');
export const handle = <Request>(name: string, run: Handler<Request>) =>
  void handlers.set(name, run as Handler);
export const call = (name: string, request: object = {}) =>
  handlers.get(name)?.(request as never, { signal: null });
export const handlerFor = (name: string) => handlers.get(name);
export const handlerCount = () => handlers.size;

function plainValue(this: Record<string, unknown>, key: string, value: unknown) {
  const original = this[key];
  if (typeof value === 'bigint') return Number(value);
  return original instanceof Uint8Array ? Buffer.from(original).toString('base64') : value;
}

export async function serveRpc(res: ServerResponse, body: Buffer, name: string) {
  const run = handlers.get(name);
  if (!run) return res.writeHead(404).end();
  try {
    const answer = await run(JSON.parse(body.toString() || '{}') as never, { signal: null });
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(answer ?? {}, plainValue));
  } catch (error) {
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ code: 'internal', message: String((error as Error).message) }));
  }
}
