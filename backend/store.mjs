// Tiny JSON-file store for the local backend. Single user, single process.
import fs from 'node:fs';
import path from 'node:path';

import * as Platform from './platform.mjs';

const FILE = process.env.BROK_DB || path.join(Platform.DATA, 'brok-db.json');
fs.mkdirSync(path.dirname(FILE), { recursive: true });

const empty = () => ({
  agents: {},
  settings: {},
  transcripts: {},
  routines: {},
  skills: {},
  memories: [],
  tasks: {},
  kv: {},
});
export const db = fs.existsSync(FILE)
  ? { ...empty(), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }
  : empty();

let timer = null;
let frozen = false;
export const freeze = () => {
  frozen = true;
  clearTimeout(timer);
};
export function save() {
  if (frozen) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const tmp = FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, FILE);
  }, 50);
}
export const now = () => Date.now();
export const rid = (p = '') => p + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
