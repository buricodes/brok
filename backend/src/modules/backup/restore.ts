import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { freeze } from '../../lib/store.ts';
import { autoBackup, automaticKey, FOLDER } from './backup.ts';
import { HOME, whatToRestore } from './contents.ts';
import { unlock } from './sealedFile.ts';
import type { RestoreWish } from './types.ts';

const RESTART_AFTER_MS = 500;

const remove = (folder: string) => fs.rmSync(folder, { recursive: true, force: true });

async function openIn(workFolder: string, source: string, { pass, auto }: RestoreWish) {
  const packed = path.join(workFolder, 'b.tgz');
  try {
    await unlock(source, auto ? automaticKey() : pass, packed);
  } catch (error) {
    remove(workFolder);
    throw error;
  }
  return packed;
}

function putBack(unpacked: string) {
  for (const part of whatToRestore(unpacked)) {
    const target = path.join(HOME, part);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    remove(target);
    fs.cpSync(path.join(unpacked, part), target, { recursive: true });
  }
}

export async function restore(wish: RestoreWish) {
  const { file, auto } = wish;
  const source = auto ? path.join(FOLDER, path.basename(String(file))) : String(file);
  if (!fs.existsSync(source)) throw new Error('Backup file not found.');
  const workFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-restore-'));
  const packed = await openIn(workFolder, source, wish);
  await autoBackup().catch(() => {});
  freeze();
  const unpacked = path.join(workFolder, 'x');
  fs.mkdirSync(unpacked);
  execFileSync('/usr/bin/tar', ['-xzf', packed, '-C', unpacked]);
  putBack(unpacked);
  remove(workFolder);
  setTimeout(() => process.exit(0), RESTART_AFTER_MS);
  return { restored: true };
}
