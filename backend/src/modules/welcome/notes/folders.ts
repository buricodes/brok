import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';

const NOTE = /\.(md|markdown|txt|org|rtf)$/i;
const SKIPPED = new Set(['node_modules', '.git', '.obsidian', '.trash']);
const MOST_NOTES = 20_000;

export function isFolder(place: string) {
  try {
    return fs.statSync(place).isDirectory();
  } catch {
    return false;
  }
}

export const shortPath = (place: string) =>
  place.startsWith(Platform.HOME + path.sep) ? `~${place.slice(Platform.HOME.length)}` : place;

async function entriesOf(folder: string, root: string) {
  try {
    return await fs.promises.readdir(folder, { withFileTypes: true });
  } catch (error) {
    if (folder === root) throw error;
    return [];
  }
}

export async function countNotes(root: string) {
  let count = 0;
  const waiting = [root];
  while (waiting.length && count < MOST_NOTES) {
    const folder = waiting.shift()!;
    for (const entry of await entriesOf(folder, root)) {
      if (entry.name.startsWith('.') || SKIPPED.has(entry.name)) continue;
      if (entry.isDirectory()) waiting.push(path.join(folder, entry.name));
      else if (NOTE.test(entry.name)) count++;
    }
  }
  return count;
}
