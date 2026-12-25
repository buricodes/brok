import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const LIBRARY = path.join(os.homedir(), 'Brok/library');
const LIST = path.join(LIBRARY, 'index.json');

export interface LibraryEntry {
  file: string;
  type: string;
  title: string;
  source: string;
  collected: string;
  topics: string[];
  summary: string;
  screenshot?: string;
}

function readList(): unknown[] {
  try {
    return JSON.parse(fs.readFileSync(LIST, 'utf8'));
  } catch {
    return [];
  }
}

export function addToList(entry: LibraryEntry) {
  const list = readList();
  list.push(entry);
  fs.writeFileSync(LIST, JSON.stringify(list, null, 2));
}
