import fs from 'node:fs';
import path from 'node:path';
import type { FileFacts, FileKind } from '../../../shared/chatFiles.ts';
import { countIn } from './archive/index.ts';
import { pagesIn } from './pdfPages.ts';
import { readTable } from './table.ts';

const KINDS: Record<string, FileKind> = {
  '.csv': 'table',
  '.tsv': 'table',
  '.pdf': 'pdf',
  '.html': 'page',
  '.htm': 'page',
  '.zip': 'archive',
};
const MOST_KEPT = 500;
const COUNTERS: Record<FileKind, (file: string) => Promise<number | null>> = {
  table: async file => (await readTable(file)).total,
  pdf: pagesIn,
  page: async () => null,
  archive: countIn,
  other: async () => null,
};
const counted = new Map<string, Promise<number | null>>();

function countOf(file: string, kind: FileKind, { size, mtimeMs }: fs.Stats) {
  const key = `${file}|${size}|${mtimeMs}`;
  const known = counted.get(key);
  if (known) return known;
  const count = COUNTERS[kind](file).catch(() => null);
  counted.set(key, count);
  const [oldest] = counted.keys();
  if (counted.size > MOST_KEPT && oldest) counted.delete(oldest);
  return count;
}

export async function factsOf(file: string): Promise<FileFacts> {
  const stat = fs.statSync(file);
  const kind = KINDS[path.extname(file).toLowerCase()] ?? 'other';
  return {
    path: file,
    name: path.basename(file),
    size: stat.size,
    kind,
    count: await countOf(file, kind, stat),
  };
}
