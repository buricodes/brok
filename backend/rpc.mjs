import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const logFile = fs.createWriteStream(process.env.BROK_LOG || path.join(here, 'calls.log'), { flags: 'a' });
const handlers = new Map();

export const PORT = Number(process.env.BROK_PORT || 8799);
export const USER = { sub: 'user_brok_local', email: 'me@brok.local', name: 'Me' };

export const log = (...parts) => logFile.write(parts.join(' ') + '\n');
export const handle = (name, run) => void handlers.set(name, run);
export const call = (name, request = {}) => handlers.get(name)?.(request, { signal: null });
export const handlerFor = name => handlers.get(name);
export const handlerCount = () => handlers.size;

function plainValue(key, value) {
  const original = this[key];
  if (typeof value === 'bigint') return Number(value);
  return original instanceof Uint8Array ? Buffer.from(original).toString('base64') : value;
}

export async function serveRpc(res, body, name) {
  const run = handlers.get(name);
  if (!run) return res.writeHead(404).end();
  try {
    const answer = await run(JSON.parse(body.toString() || '{}'), { signal: null });
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(answer ?? {}, plainValue));
  } catch (error) {
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ code: 'internal', message: String(error.message) }));
  }
}
