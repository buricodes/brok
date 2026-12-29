import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../platform.ts';
import { now } from '../store.ts';
import { mime } from './mime.ts';

export const UPLOADS = process.env.BROK_UPLOADS || path.join(Platform.DATA, 'uploads');
const LARGEST_BYTES = 2 * 1024 ** 3;
const SESSION_MS = 3600_000;
const TOKEN_BYTES = 16;
const SINGLE_PUT = 2;
const NOT_FOUND = 4;

interface Upload {
  file: string;
  name: string;
  size: number;
}
interface UploadStart {
  agentId?: string;
  fileName?: string;
  sizeBytes?: number | bigint | string;
}
interface UploadChunk {
  agentId?: string;
  uploadId: string;
  fileName?: string;
  offset: number | bigint | string;
  data: Uint8Array;
}
type Finished =
  | { refusal: number; alias?: undefined }
  | { alias: string; fileName: string; sizeBytes: bigint; contentType: string };

const pending = new Map<string, Upload>();

function newFolder(agentId: string | undefined, name: string) {
  const folder = path.join(UPLOADS, agentId || 'shared', name);
  fs.mkdirSync(folder, { recursive: true });
  return folder;
}

export function begin({ agentId, fileName, sizeBytes }: UploadStart, base: string) {
  const token = crypto.randomBytes(TOKEN_BYTES).toString('hex');
  const folder = newFolder(agentId, token.slice(0, 8));
  const name = path.basename(fileName || 'file').replace(/[\0/]/g, '_');
  pending.set(token, { file: path.join(folder, name), name, size: Number(sizeBytes) });
  return {
    mode: SINGLE_PUT,
    uploadToken: token,
    limitBytes: BigInt(LARGEST_BYTES),
    sessionExpiresAtMs: BigInt(now() + SESSION_MS),
    put: { url: `${base}/upload/${token}`, headers: {}, expiresAtMs: BigInt(now() + SESSION_MS) },
  };
}

export const isExpected = (token: string) => pending.has(token);

export function put(token: string, content: Buffer) {
  const upload = pending.get(token);
  if (!upload) return false;
  fs.writeFileSync(upload.file, content);
  return true;
}

export function complete(token: string): Finished {
  const upload = pending.get(token);
  if (!upload || !fs.existsSync(upload.file)) return { refusal: NOT_FOUND };
  pending.delete(token);
  return {
    alias: upload.file,
    fileName: upload.name,
    sizeBytes: BigInt(fs.statSync(upload.file).size),
    contentType: mime(upload.file),
  };
}

export function chunk({ agentId, uploadId, fileName, offset, data }: UploadChunk) {
  const folder = newFolder(agentId, String(uploadId).slice(0, 12));
  const file = path.join(folder, path.basename(fileName || 'file'));
  const start = Number(offset);
  const handle = fs.openSync(file, start === 0 ? 'w' : 'r+');
  fs.writeSync(handle, data, 0, data.length, start);
  fs.closeSync(handle);
  return { receivedBytes: BigInt(start + data.length), path: file };
}
