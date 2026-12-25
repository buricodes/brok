import fs from 'node:fs';
import path from 'node:path';
import * as Platform from './platform.ts';
import type { Db } from '../types/data.ts';

const FILE = process.env.BROK_DB || path.join(Platform.DATA, 'brok-db.json');
fs.mkdirSync(path.dirname(FILE), { recursive: true });

const empty = (): Db => ({
  agents: {},
  settings: {},
  transcripts: {},
  routines: {},
  skills: {},
  memories: [],
  tasks: {},
  kv: {},
});
export const db: Db = fs.existsSync(FILE)
  ? { ...empty(), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }
  : empty();

const SAVE_AFTER_MS = 50;

let timer: NodeJS.Timeout | undefined | null = null;
let frozen = false;
export const freeze = () => {
  frozen = true;
  clearTimeout(timer!);
};
export function save() {
  if (frozen) return;
  clearTimeout(timer!);
  timer = setTimeout(() => {
    const unfinished = FILE + '.tmp';
    fs.writeFileSync(unfinished, JSON.stringify(db));
    fs.renameSync(unfinished, FILE);
  }, SAVE_AFTER_MS);
}
export const now = () => Date.now();
export const rid = (prefix = '') =>
  prefix + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
