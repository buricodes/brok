import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const LIVE = path.join(os.homedir(), 'Library/Application Support/Brok');
export const LIVE_FILES = path.join(os.homedir(), 'Brok');
export const COPIES = path.join(LIVE_FILES, 'Safe copies');
export const DATABASE = 'brok-db.json';

export const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
export const filesIn = folder =>
  fs.existsSync(folder)
    ? fs
        .readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => path.join(entry.parentPath, entry.name))
    : [];

export function copyNamed(name) {
  const known = fs.existsSync(COPIES) ? fs.readdirSync(COPIES) : [];
  if (!name || !known.includes(name)) throw new Error(`Name one of these copies: ${known.join(', ')}`);
  return path.join(COPIES, name);
}
