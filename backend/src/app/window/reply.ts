import fs from 'node:fs';
import type { ServerResponse } from 'node:http';
import { inPublic } from '../../lib/backendFolder.ts';

const DAY_IN_BROWSER = 'private, max-age=86400';

const plainNumber = (_: string, value: unknown) => (typeof value === 'bigint' ? Number(value) : value);
export const asJson = (value: unknown) => JSON.stringify(value, plainNumber);

export function sendAnswer(res: ServerResponse, answer: unknown, status = 200) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(asJson(answer ?? {}));
}
export const sendNotFound = (res: ServerResponse) => sendAnswer(res, { error: 'not found' }, 404);

export function sendPageFile(res: ServerResponse, file: string, type: string) {
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(fs.readFileSync(inPublic(file)));
}
export function sendPhoto(res: ServerResponse, file: string | null | undefined, type = 'image/jpeg') {
  if (!file) return sendNotFound(res);
  res.writeHead(200, { 'content-type': type, 'cache-control': DAY_IN_BROWSER });
  fs.createReadStream(file).pipe(res);
}
