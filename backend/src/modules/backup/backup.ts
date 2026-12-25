import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as KeyStore from '../../lib/keystore.ts';
import { db, now, save } from '../../lib/store.ts';
import { HOME } from './contents.ts';
import { lock } from './sealedFile.ts';

export const FOLDER = path.join(HOME, 'Brok/Backups');
const ENDING = '.brokbackup';
const MOST_KEPT = 7;
const SHORTEST_PASSWORD = 8;
const DAY_MS = 24 * 60 * 60_000;
const LOOK_EVERY_MS = 60 * 60_000;
const FIRST_LOOK_MS = 60_000;
const KEYCHAIN = 'Brok Backup';
const KEY_BYTES = 32;

export function automaticKey() {
  const saved = KeyStore.read(KEYCHAIN, 'auto');
  if (saved) return saved;
  const key = crypto.randomBytes(KEY_BYTES).toString('hex');
  KeyStore.write(KEYCHAIN, 'auto', key);
  return key;
}

const twoDigits = (number: number) => String(number).padStart(2, '0');

function timeForName() {
  const time = new Date();
  const day = [time.getFullYear(), twoDigits(time.getMonth() + 1), twoDigits(time.getDate())].join('-');
  return `${day} ${twoDigits(time.getHours())}.${twoDigits(time.getMinutes())}`;
}

export async function exportTo(password: unknown) {
  if (String(password || '').length < SHORTEST_PASSWORD)
    throw new Error('Use a password of at least 8 characters.');
  return lock(path.join(HOME, 'Downloads', `Brok backup ${timeForName()}${ENDING}`), password);
}

export function list() {
  if (!fs.existsSync(FOLDER)) return [];
  return fs
    .readdirSync(FOLDER)
    .filter(name => name.endsWith(ENDING))
    .map(name => {
      const file = path.join(FOLDER, name);
      const { mtimeMs, size } = fs.statSync(file);
      return { name, path: file, auto: name.startsWith('auto '), at: mtimeMs, bytes: size };
    })
    .sort((a, b) => b.at - a.at);
}

export async function autoBackup() {
  const saved = await lock(path.join(FOLDER, `auto ${timeForName()}${ENDING}`), automaticKey());
  const automatic = list().filter(backup => backup.auto);
  for (const backup of automatic.slice(MOST_KEPT)) fs.rmSync(backup.path, { force: true });
  db.lastAutoBackup = now();
  save();
  return saved;
}

function backUpOnceADay() {
  if (now() - (db.lastAutoBackup || 0) > DAY_MS) autoBackup().catch(() => {});
}

export function startAuto() {
  setTimeout(backUpOnceADay, FIRST_LOOK_MS);
  setInterval(backUpOnceADay, LOOK_EVERY_MS).unref();
}
