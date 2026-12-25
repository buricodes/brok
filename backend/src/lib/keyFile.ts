import fs from 'node:fs';
import path from 'node:path';
import { DATA } from './platform/system.ts';

const KEY = /^[\w-]{43}$/;

export const KEY_FILE = path.join(DATA, 'window.key');
export const KEY_HEADER = 'x-brok-key';

export function readKey() {
  try {
    const saved = fs.readFileSync(KEY_FILE, 'utf8').trim();
    return KEY.test(saved) ? saved : '';
  } catch {
    return '';
  }
}
