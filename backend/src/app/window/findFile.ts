import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';

const HOME = os.homedir();
const LIBRARY = path.join(HOME, 'Brok', 'library');
const ELSEWHERE = ['/tmp/', '/Volumes/', '/private/'];
const SEARCH_DEPTH = 4;
const BOT_FILES = 120;
const BOT_FILES_DEPTH = 3;
const SKIPPED = new Set(['node_modules', '.git', '.claude', '.cache', '__pycache__']);
const PICTURE = /\.(png|jpe?g|gif|webp)$/i;

interface BotFile {
  path: string;
  name: string;
  size: number;
  at: number;
  image: boolean;
}

export const folderOfBot = (botId: unknown) =>
  path.join(Platform.DATA, 'bots', String(botId || '').replace(/[^\w-]/g, ''));

function itemsIn(folder: string) {
  try {
    return fs.readdirSync(folder, { withFileTypes: true });
  } catch {
    return [];
  }
}
function statOf(file: string) {
  try {
    return fs.statSync(file);
  } catch {
    return null;
  }
}
const mayOpen = (file: string) =>
  file === HOME || file.startsWith(HOME + path.sep) || ELSEWHERE.some(place => file.startsWith(place));

const cleaned = (written: unknown) =>
  String(written || '')
    .trim()
    .replace(/^[`'"]+|[`'":,.]+$/g, '')
    .replace(/^~(?=\/)/, HOME);

function search(folder: string, name: string, depth: number): string | null {
  const items = itemsIn(folder);
  if (items.some(item => item.name === name)) return path.join(folder, name);
  if (depth <= 0) return null;
  for (const item of items) {
    if (!item.isDirectory() || item.name.startsWith('.') || item.name === 'node_modules') continue;
    const found = search(path.join(folder, item.name), name, depth - 1);
    if (found) return found;
  }
  return null;
}

export function findFile(written: unknown, botId?: unknown): string {
  const wanted = cleaned(written);
  const isAbsolute = path.isAbsolute(wanted);
  const ownFolders = [...(botId ? [folderOfBot(botId)] : []), LIBRARY];
  const topics = itemsIn(LIBRARY)
    .filter(item => item.isDirectory())
    .map(item => path.join(LIBRARY, item.name));
  const places = isAbsolute ? ['/'] : [...ownFolders, path.join(HOME, 'Brok'), HOME, ...topics];
  for (const place of places) {
    const file = path.resolve(place, wanted);
    if (mayOpen(file) && fs.existsSync(file)) return file;
  }
  const name = path.basename(wanted);
  if (name && !isAbsolute)
    for (const folder of ownFolders) {
      const found = search(folder, name, SEARCH_DEPTH);
      if (found) return found;
    }
  throw new Error('Could not find that file');
}

export function filesOfBot(botId: unknown) {
  const root = folderOfBot(botId);
  const files: BotFile[] = [];
  const walk = (folder: string, depth: number) => {
    for (const item of itemsIn(folder)) {
      if (item.name.startsWith('.') || SKIPPED.has(item.name)) continue;
      const file = path.join(folder, item.name);
      if (item.isDirectory()) {
        if (depth < BOT_FILES_DEPTH) walk(file, depth + 1);
        continue;
      }
      const stat = statOf(file);
      if (!stat) continue;
      files.push({
        path: file,
        name: path.relative(root, file),
        size: stat.size,
        at: stat.mtimeMs,
        image: PICTURE.test(item.name),
      });
    }
  };
  walk(root, 0);
  return { files: files.sort((a, b) => b.at - a.at).slice(0, BOT_FILES) };
}
