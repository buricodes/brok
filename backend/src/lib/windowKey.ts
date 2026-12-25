import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage } from 'node:http';
import { DATA } from './platform/system.ts';
import { KEY_FILE, KEY_HEADER, readKey } from './keyFile.ts';

const KEY_BYTES = 32;
const ONLY_THE_USER = 0o600;

function makeKey() {
  const made = crypto.randomBytes(KEY_BYTES).toString('base64url');
  fs.mkdirSync(DATA, { recursive: true });
  fs.rmSync(KEY_FILE, { force: true });
  fs.writeFileSync(KEY_FILE, made, { mode: ONLY_THE_USER });
  return made;
}

const isNeeded = process.env.BROK_WITHOUT_KEY !== '1';
const key = readKey() || makeKey();
const expected = Buffer.from(key);

export const keyFor = (purpose: string) =>
  crypto.createHmac('sha256', key).update(purpose).digest('base64url');

export function hasKey(req: IncomingMessage) {
  if (!isNeeded) return true;
  const given = Buffer.from(String(req.headers[KEY_HEADER] || ''));
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}
