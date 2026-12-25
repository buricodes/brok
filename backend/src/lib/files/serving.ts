import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';
import path from 'node:path';
import { now } from '../store.ts';
import { mime } from './mime.ts';
import { UPLOADS } from './uploads.ts';

const SENT = path.join(UPLOADS, 'sent');
const LINK_MS = 3600_000;
const TOKEN_BYTES = 16;
const SENT_ID_BYTES = 8;
const USUAL_PIECE = 1 << 20;
const FOUND = 1;
const NOT_FOUND = 2;

const served = new Map<string, string>();

const localPath = (address: string) =>
  address.startsWith('file://') ? decodeURIComponent(new URL(address).pathname) : address;
const nameInUrl = (file: string) => encodeURIComponent(path.basename(file));

export function readUrl(address: string, base: string) {
  const file = localPath(address);
  if (!path.isAbsolute(file) || !fs.existsSync(file)) return { path: address, outcome: NOT_FOUND };
  const token = crypto.randomBytes(TOKEN_BYTES).toString('hex');
  served.set(token, file);
  const { size, mtimeMs } = fs.statSync(file);
  return {
    path: address,
    outcome: FOUND,
    url: `${base}/files/${token}/${nameInUrl(file)}`,
    expiresAtMs: BigInt(now() + LINK_MS),
    contentType: mime(file),
    sizeBytes: BigInt(size),
    etag: String(mtimeMs),
  };
}

export function keepSent(file: string) {
  const id = crypto.randomBytes(SENT_ID_BYTES).toString('hex');
  const folder = path.join(SENT, id);
  fs.mkdirSync(folder, { recursive: true });
  fs.copyFileSync(file, path.join(folder, path.basename(file)));
  return `http://127.0.0.1:${process.env.BROK_PORT || 8799}/files/sent-${id}/${nameInUrl(file)}`;
}

export function servedPath(token: string) {
  if (served.has(token)) return served.get(token);
  const id = /^sent-([0-9a-f]{16})$/.exec(token)?.[1];
  if (!id) return null;
  const folder = path.join(SENT, id);
  const name = fs.existsSync(folder) && fs.readdirSync(folder)[0];
  return name ? path.join(folder, name) : null;
}

export function readChunk(address: string, offset: number | bigint | string, length?: number) {
  const file = localPath(address);
  const { size } = fs.statSync(file);
  const start = Number(offset);
  const data = Buffer.alloc(Math.max(0, Math.min(length || USUAL_PIECE, size - start)));
  const handle = fs.openSync(file, 'r');
  fs.readSync(handle, data, 0, data.length, start);
  fs.closeSync(handle);
  return { data, totalSize: BigInt(size) };
}

function askedPart(range: string | undefined, size: number) {
  const [, first, last] = /bytes=(\d*)-(\d*)/.exec(range || '') ?? [];
  if (first === undefined) return null;
  if (!first) return { start: Math.max(0, size - Number(last)), end: size - 1 };
  return { start: Number(first), end: last ? Math.min(Number(last), size - 1) : size - 1 };
}

export function stream(
  request: IncomingMessage,
  response: ServerResponse,
  file: string,
  headers: OutgoingHttpHeaders = {},
) {
  const { size } = fs.statSync(file);
  const part = askedPart(request.headers.range, size);
  const about = { 'content-type': mime(file), 'accept-ranges': 'bytes', ...headers };
  if (!part) {
    response.writeHead(200, { ...about, 'content-length': size });
    fs.createReadStream(file).pipe(response);
    return;
  }
  const { start, end } = part;
  if (start >= size || start > end) {
    response.writeHead(416, { 'content-range': `bytes */${size}` });
    response.end();
    return;
  }
  response.writeHead(206, {
    ...about,
    'content-range': `bytes ${start}-${end}/${size}`,
    'content-length': end - start + 1,
  });
  fs.createReadStream(file, { start, end }).pipe(response);
}
