import { open } from 'node:fs/promises';
import type { Table } from '../../../shared/chatFiles.ts';
import { rowsOfCells, separatorOf, wordsIn } from './text.ts';

const MOST_BYTES = 2_000_000;
const MOST_ROWS = 2000;
const MOST_COLUMNS = 60;
const LONGEST_CELL = 2000;

async function readStart(file: string) {
  const handle = await open(file);
  try {
    const { size } = await handle.stat();
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(Math.min(size, MOST_BYTES)));
    return { bytes: buffer.subarray(0, bytesRead), isWhole: size <= MOST_BYTES };
  } finally {
    await handle.close();
  }
}

const hasWords = (row: string[]) => row.some(cell => cell.trim());

export async function readTable(file: string): Promise<Table> {
  const { bytes, isWhole } = await readStart(file);
  const text = wordsIn(bytes, !isWhole);
  const read = [...rowsOfCells(text, separatorOf(text))];
  const [columns = [], ...rows] = (isWhole ? read : read.slice(0, -1)).filter(hasWords);
  const width = Math.min(
    MOST_COLUMNS,
    Math.max(columns.length, ...rows.slice(0, MOST_ROWS).map(row => row.length)),
  );
  const fitted = (row: string[]) =>
    Array.from({ length: width }, (_, place) => (row[place] ?? '').trim().slice(0, LONGEST_CELL));
  return {
    columns: fitted(columns),
    rows: rows.slice(0, MOST_ROWS).map(fitted),
    total: isWhole ? rows.length : null,
  };
}
