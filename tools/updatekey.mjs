import { execFileSync } from 'node:child_process';
import { createPrivateKey, createPublicKey } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const KEY_FILE = path.resolve(import.meta.dirname, '../build/update-key.pem');
const PLACE = ['-s', 'Brok update signing key', '-a', 'release'];
const NOT_THERE =
  'The update signing key is not in build/ and not in your Keychain. Put your copy back as build/update-key.pem.';

export const publicPart = key =>
  createPublicKey(createPrivateKey(key)).export({ type: 'spki', format: 'der' }).toString('base64');

export function saveInKeychain(key) {
  const place = PLACE.map(word => `"${word}"`).join(' ');
  const line = `add-generic-password -U ${place} -T "" -w "${Buffer.from(key).toString('base64')}"\n`;
  execFileSync('/usr/bin/security', ['-i'], { input: line, stdio: ['pipe', 'ignore', 'pipe'] });
}

export function readFromKeychain() {
  try {
    const saved = execFileSync('/usr/bin/security', ['find-generic-password', ...PLACE, '-w'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return Buffer.from(saved.trim(), 'base64').toString();
  } catch {
    throw new Error(NOT_THERE);
  }
}

export const readUpdateKey = () =>
  fs.existsSync(KEY_FILE) ? fs.readFileSync(KEY_FILE, 'utf8') : readFromKeychain();
