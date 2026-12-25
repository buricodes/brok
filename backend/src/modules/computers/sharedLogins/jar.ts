import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as KeyStore from '../../../lib/keystore.ts';
import * as Platform from '../../../lib/platform.ts';
import type { Cookie } from '../types.ts';

interface Seen {
  browser?: string;
  cookies: [id: string, signature: string | undefined][];
}
interface Saved {
  cookies?: Record<string, Cookie>;
  seen?: [boxName: string, seen: Seen][];
}

const FILE = path.join(Platform.DATA, 'logins.enc');
const SERVICE = 'Brok Logins';
const CIPHER = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

let isLocked = false;

function readKey() {
  let key = KeyStore.look(SERVICE, 'jar');
  if (!/^[0-9a-f]{64}$/.test(key)) {
    key = crypto.randomBytes(32).toString('hex');
    KeyStore.write(SERVICE, 'jar', key);
    fs.rmSync(FILE, { force: true });
  }
  return Buffer.from(key, 'hex');
}

function decrypt(sealed: Buffer) {
  const decipher = crypto.createDecipheriv(CIPHER, readKey(), sealed.subarray(0, IV_BYTES));
  decipher.setAuthTag(sealed.subarray(sealed.length - TAG_BYTES));
  const data = sealed.subarray(IV_BYTES, sealed.length - TAG_BYTES);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString();
}

function encrypt(words: string) {
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(CIPHER, readKey(), iv);
  const data = Buffer.concat([cipher.update(words), cipher.final()]);
  return Buffer.concat([iv, data, cipher.getAuthTag()]);
}

function load(): Saved {
  isLocked = false;
  try {
    return JSON.parse(decrypt(fs.readFileSync(FILE)));
  } catch (error) {
    isLocked = error instanceof KeyStore.Locked;
    return {};
  }
}

const isOldFormat = (saved: Saved) => !saved.cookies && !saved.seen;

const saved = load();
export const jar: Record<string, Cookie> = isOldFormat(saved)
  ? (saved as Record<string, Cookie>)
  : saved.cookies || {};
export const seen = new Map<string, Seen>(saved.seen || []);

export function saveJar() {
  if (isLocked) {
    const { cookies = {} } = load();
    if (isLocked) return;
    for (const [id, cookie] of Object.entries(cookies)) jar[id] ??= cookie;
  }
  const sealed = encrypt(JSON.stringify({ cookies: jar, seen: [...seen] }));
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE + '.tmp', sealed, { mode: 0o600 });
  fs.renameSync(FILE + '.tmp', FILE);
}

export const count = () => new Set(Object.values(jar).map(({ domain }) => domain.replace(/^\./, ''))).size;
