import fs from 'node:fs';
import type { ServerResponse } from 'node:http';

export const ANSWERED = Symbol('answered');
export const OK = { ok: true };

export class Refusal extends Error {
  declare status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function sendJson(res: ServerResponse, value: unknown, status = 200) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(value));
}

export function sendPicture(
  res: ServerResponse,
  file: string | null | undefined,
  { type, missing }: { type: string; missing: string },
) {
  if (file) {
    res.writeHead(200, { 'content-type': type, 'cache-control': 'max-age=86400' });
    res.end(fs.readFileSync(file));
  } else {
    res.writeHead(404, { 'cache-control': missing });
    res.end();
  }
  return ANSWERED;
}
