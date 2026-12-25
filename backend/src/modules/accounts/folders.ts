import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Config from '../../config/config.ts';
import * as Platform from '../../lib/platform.ts';
import { isKey } from './repository.ts';

const ROOT = path.join(Platform.DATA, 'claude-accounts');
const DEFAULT_FOLDER = path.join(os.homedir(), '.claude');

export const DEFAULT = 'default';
export const LEGACY = 'legacy';

fs.mkdirSync(ROOT, { recursive: true });

export const currentFolder = () => Config.get().claudeConfigDir || null;
export function currentId(): string {
  const folder = currentFolder();
  if (!folder) return DEFAULT;
  return folder.startsWith(ROOT + path.sep) ? path.basename(folder) : LEGACY;
}

export function folderOf(id: string) {
  if (id === DEFAULT) return null;
  return id === LEGACY ? currentFolder() : path.join(ROOT, id);
}
export const makeFolder = (id: string) => fs.mkdirSync(folderOf(id)!, { recursive: true });
export const removeFolder = (id: string) => fs.rmSync(folderOf(id)!, { recursive: true, force: true });
export const chatsIn = (folder: string | null) => path.join(folder || DEFAULT_FOLDER, 'projects');

export const signedInHere = () =>
  fs
    .readdirSync(ROOT, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !isKey(entry.name))
    .map(({ name }) => name);

export const planIds = () => [DEFAULT, ...signedInHere(), ...(currentId() === LEGACY ? [LEGACY] : [])];
export const isUsable = (id: string) =>
  id === DEFAULT || signedInHere().includes(id) || isKey(id) || (id === LEGACY && currentId() === LEGACY);
