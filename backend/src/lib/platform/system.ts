import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const MAC = process.platform === 'darwin';
export const LINUX = process.platform === 'linux';
export const HOME = os.homedir();

const usualDataFolder = () =>
  MAC
    ? path.join(HOME, 'Library/Application Support/Brok')
    : path.join(process.env.XDG_DATA_HOME || path.join(HOME, '.local/share'), 'brok');

export const DATA = process.env.BROK_DATA || usualDataFolder();
export const LOGS = MAC ? path.join(HOME, 'Library/Logs/Brok') : path.join(DATA, 'logs');

export function isFile(file: string) {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

const programs = new Map<string, boolean>();

export function has(program: string): boolean {
  const known = programs.get(program);
  if (known !== undefined) return known;
  const folders = (process.env.PATH || '/usr/bin:/bin').split(':');
  const isThere = folders.some(folder => isFile(path.join(folder, program)));
  programs.set(program, isThere);
  return isThere;
}

export function cpuName() {
  try {
    if (MAC) return execFileSync('/usr/sbin/sysctl', ['-n', 'machdep.cpu.brand_string']).toString().trim();
  } catch {}
  return os.cpus()[0]?.model || '';
}
