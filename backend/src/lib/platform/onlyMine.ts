import fs from 'node:fs';
import path from 'node:path';
import { DATA, HOME } from './system.ts';

const ONLY_THE_USER = 0o700;

export function keepFoldersPrivate(folders = [DATA, path.join(HOME, 'Brok')]) {
  for (const folder of folders) {
    fs.mkdirSync(folder, { recursive: true, mode: ONLY_THE_USER });
    fs.chmodSync(folder, ONLY_THE_USER);
  }
}
