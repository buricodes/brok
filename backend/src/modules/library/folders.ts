import type { Dirent } from 'node:fs';
import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import { db } from '../../lib/store.ts';
import type { LibraryKind } from './types.ts';

const BROK = path.join(Platform.HOME, 'Brok');
export const LIBRARY = process.env.BROK_LIBRARY || path.join(BROK, 'library');
export const MADE = path.join(BROK, 'generated');
const BOTS = path.join(Platform.DATA, 'bots');
export const botFolder = (botId: string) => path.join(BOTS, botId);

const MOST_FILES = 4000;
const ENDINGS = {
  picture: 'png jpg jpeg webp gif heic svg avif',
  video: 'mp4 mov webm m4v',
  table: 'csv tsv xlsx xls numbers',
  doc: 'pdf doc docx pages rtf odt md txt html key ppt pptx',
};
const KIND_OF_ENDING: Record<string, LibraryKind> = Object.fromEntries(
  Object.entries(ENDINGS).flatMap(([kind, endings]) =>
    endings.split(' ').map(ending => [ending, kind as LibraryKind]),
  ),
);
const SKIPPED_FOLDERS = new Set(['node_modules', 'app-pictures', '__pycache__', 'venv', 'dist', 'build']);
const HOUSEKEEPING = /^(claude|agents|memory|index|readme|license|requirements)\.(md|txt)$/i;

export const kindOf = (file: string) => KIND_OF_ENDING[path.extname(file).slice(1).toLowerCase()];

export function titleOf(name: string) {
  const title = name
    .replace(/\.[a-z0-9]{1,8}$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return title ? title.charAt(0).toUpperCase() + title.slice(1) : name;
}

async function entriesOf(folder: string): Promise<Dirent[]> {
  try {
    return await fs.promises.readdir(folder, { withFileTypes: true });
  } catch {
    return [];
  }
}

const isWorthKeeping = (entry: Dirent) =>
  entry.isFile() && !!kindOf(entry.name) && !HOUSEKEEPING.test(entry.name);

export async function filesIn(
  folder: string,
  depth: number,
  known: Set<string>,
  found: string[] = [],
): Promise<string[]> {
  for (const entry of await entriesOf(folder)) {
    if (found.length >= MOST_FILES || entry.name.startsWith('.') || SKIPPED_FOLDERS.has(entry.name)) continue;
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      if (depth > 0) await filesIn(file, depth - 1, known, found);
      continue;
    }
    if (isWorthKeeping(entry) && !known.has(file)) found.push(file);
  }
  return found;
}

function nameOfRoot(root: string, botId: string | undefined) {
  if (root === MADE) return 'Made for you';
  if (root === LIBRARY) return 'Library';
  return `${db.agents[botId!]?.name || 'Bot'}'s folder`;
}

export function shelfOf(file: string, botId: string | undefined): { dir: string; aside?: true } {
  const roots = [LIBRARY, MADE, botId && botFolder(botId)];
  const root = roots.find(folder => folder && file.startsWith(folder + path.sep));
  if (!root) return { dir: 'Sent in chats' };
  const folders = path.relative(root, file).split(path.sep).slice(0, -1);
  const isAside = folders.some(folder => folder.startsWith('_'));
  const last = folders.filter(folder => !folder.startsWith('_')).at(-1);
  return { dir: last ? titleOf(last) : nameOfRoot(root, botId), ...(isAside ? { aside: true } : {}) };
}
