import type { IncomingMessage, ServerResponse } from 'node:http';
import { hasKey } from './windowKey.ts';

const LOCAL_HOST = /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i;
const SIMPLE_TYPE = /^(text\/plain|application\/x-www-form-urlencoded|multipart\/form-data)?$/i;
const WARN_EVERY_MS = 10_000;
let warnedAt = 0;

function websiteOf(origin: string) {
  try {
    const page = new URL(origin);
    return /^https?:$/.test(page.protocol) ? page : null;
  } catch {
    return null;
  }
}

export function allowed(req: IncomingMessage, { openFiles = false } = {}) {
  if (!LOCAL_HOST.test(String(req.headers.host || ''))) return refuse(req, 'host');
  const origin = req.headers.origin;
  if (!origin) return true;
  const page = websiteOf(origin);
  if (page) return page.host === req.headers.host || openFiles || refuse(req, 'origin');
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
  const type = String(req.headers['content-type'] || '')
    .split(';')[0]!
    .trim();
  return !SIMPLE_TYPE.test(type) || refuse(req, 'type');
}

function refuse(req: IncomingMessage, why: string) {
  if (Date.now() - warnedAt > WARN_EVERY_MS) {
    warnedAt = Date.now();
    console.warn(
      `refused ${why}: ${req.method} ${req.url?.split('?')[0]} host=${req.headers.host} origin=${req.headers.origin || ''}`,
    );
  }
  return false;
}

export const fromBrok = (req: IncomingMessage) => allowed(req) && (hasKey(req) || refuse(req, 'key'));

export function fromBrowser(req: IncomingMessage) {
  const agent = String(req.headers['user-agent'] || '');
  return /^Mozilla\//.test(agent) && !(/Electron\//.test(agent) && /brok/i.test(agent));
}

export function deny(res: ServerResponse) {
  res.writeHead(403, { 'content-type': 'text/plain' });
  res.end('Forbidden');
}
